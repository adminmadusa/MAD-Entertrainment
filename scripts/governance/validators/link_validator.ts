// scripts/governance/validators/link_validator.ts

import { readFileSync, existsSync, readdirSync } from 'fs';
import { resolve, dirname, basename, sep } from 'path';
import { GovernanceValidator } from '../core/validator';
import { ValidationResult, ValidationError } from '../core/types';
import { parseLinksFromLine, checkPathCasing, resolveRelativePath } from '../core/markdown_utils';
import { RuleRegistry } from '../rules/registry';
import { legalDocuments } from '../../../apps/web/src/content/legalDocuments';

const workspaceRoot = resolve(__dirname, '../../..');
const legalContentDir = 'apps/web/src/content/legal/';

function publicPageRoutes(): Set<string> {
  const files = readdirSync(resolve(workspaceRoot, 'apps/web/src/app'), { recursive: true, encoding: 'utf8' });
  const routes = new Set<string>();
  for (const file of files) {
    if (basename(file) !== 'page.tsx') continue;
    const segments = file.split(sep).slice(0, -1);
    if (segments.some(segment => segment.startsWith('[') || segment.startsWith('@') || segment.startsWith('_'))) continue;
    routes.add('/' + segments.filter(segment => !/^\([^)]*\)$/.test(segment)).join('/'));
  }
  if (existsSync(resolve(workspaceRoot, 'apps/web/src/app/legal/[doc]/page.tsx'))) {
    for (const { slug } of legalDocuments) {
      if (existsSync(resolve(workspaceRoot, legalContentDir, slug + '.md'))) routes.add('/legal/' + slug);
    }
  }
  return routes;
}

/**
 * Standard GitHub slugification for internal anchors.
 */
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s\-]/g, '') // remove non-alphanumeric, spaces, hyphens
    .replace(/\s/g, '-');      // replace each space with a hyphen
}

export class LinkValidator implements GovernanceValidator {
  readonly name = 'LinkValidator';

  public async run(files: string[]): Promise<ValidationResult> {
    const errors: ValidationError[] = [];
    const warnings: ValidationError[] = [];
    const startTime = Date.now();
    let filesProcessed = 0;
    const scansLegalContent = files.some(file => file.startsWith(legalContentDir));
    const routes = scansLegalContent ? publicPageRoutes() : new Set<string>();
    for (const { slug } of scansLegalContent ? legalDocuments : []) {
      const file = legalContentDir + slug + '.md';
      if (!existsSync(resolve(workspaceRoot, file))) {
        errors.push({ file, rule: 'Broken Link Target', severity: 'ERROR', message: 'Registered legal policy file is missing.' });
      }
    }

    // Cache of file contents and their available heading anchors
    const fileAnchorCache = new Map<string, Set<string>>();

    const getFileAnchors = (relPath: string): Set<string> | null => {
      const normalizedPath = relPath.replace(/^\.\//, '');
      if (fileAnchorCache.has(normalizedPath)) {
        return fileAnchorCache.get(normalizedPath)!;
      }

      const fullPath = resolve(workspaceRoot, normalizedPath);
      if (!existsSync(fullPath)) {
        return null;
      }

      const content = readFileSync(fullPath, 'utf8');
      const lines = content.split('\n');
      const anchors = new Set<string>();
      let inCodeBlock = false;

      for (const line of lines) {
        if (line.trim().startsWith('```')) {
          inCodeBlock = !inCodeBlock;
          continue;
        }
        if (inCodeBlock) continue;

        if (line.startsWith('#')) {
          const headingMatch = /^(#+)\s+(.+)/.exec(line);
          if (headingMatch) {
            const cleanText = headingMatch[2].replace(/#+$/, '').trim();
            anchors.add(slugify(cleanText));
          }
        }
      }

      fileAnchorCache.set(normalizedPath, anchors);
      return anchors;
    };

    // Pre-populate cache for all files in the check
    for (const file of files) {
      getFileAnchors(file);
    }

    for (const rule of RuleRegistry.getAllRules()) {
      const registryPath = 'scripts/governance/rules/registry.ts';
      this.validateLinkTarget(registryPath, workspaceRoot, rule.documentation, 1, rule.id, getFileAnchors, errors);
      if (rule.governanceSource) {
        const { document, section } = rule.governanceSource;
        this.validateLinkTarget(registryPath, workspaceRoot, `${document}#${slugify(section)}`, 1, rule.id, getFileAnchors, errors);
      }
    }

    for (const relPath of files) {
      const fullPath = resolve(workspaceRoot, relPath);
      if (!existsSync(fullPath)) {
        continue;
      }

      filesProcessed++;
      const content = readFileSync(fullPath, 'utf8');
      const lines = content.split('\n');
      const fileDir = dirname(fullPath);

      // Parse reference definitions first: e.g. [ref]: url
      const refMap = new Map<string, string>();
      const refDefRegex = /^\s*\[([^\]]+)\]:\s*(\S+)/;
      for (const line of lines) {
        const match = refDefRegex.exec(line);
        if (match) {
          refMap.set(match[1].trim().toLowerCase(), match[2].trim());
        }
      }

      let inCodeBlock = false;

      for (let index = 0; index < lines.length; index++) {
        const line = lines[index];
        const lineNum = index + 1;

        if (line.trim().startsWith('```')) {
          inCodeBlock = !inCodeBlock;
          continue;
        }

        if (inCodeBlock) {
          continue;
        }

        // Parse links using stateful parser to handle balanced parentheses/brackets (e.g. Next.js router groups)
        const parsedLinks = parseLinksFromLine(line);
        for (const pl of parsedLinks) {
          if (pl.type === 'inline') {
            this.validateLinkTarget(relPath, fileDir, pl.urlOrRef, lineNum, line.trim(), getFileAnchors, errors, routes);
          } else {
            const targetUrl = refMap.get(pl.urlOrRef.toLowerCase());
            if (!targetUrl) {
              // Only report if there are reference definitions in this file (avoiding false positives like [JSON] or array indexing)
              if (refMap.size > 0 && /^[a-zA-Z]/.test(pl.urlOrRef)) {
                errors.push({
                  file: relPath,
                  line: lineNum,
                  rule: 'Broken Reference Link',
                  severity: 'ERROR',
                  snippet: line.trim(),
                  message: `Reference definition for [${pl.urlOrRef}] is missing.`,
                });
              }
            } else {
              this.validateLinkTarget(relPath, fileDir, targetUrl, lineNum, line.trim(), getFileAnchors, errors, routes);
            }
          }
        }
      }
    }

    return {
      name: this.name,
      success: errors.filter(e => e.severity === 'ERROR').length === 0,
      errors,
      warnings,
      statistics: { filesProcessed },
      executionTimeMs: Date.now() - startTime,
    };
  }

  private validateLinkTarget(
    containingFile: string,
    containingDir: string,
    url: string,
    lineNum: number,
    snippet: string,
    getFileAnchors: (relPath: string) => Set<string> | null,
    errors: ValidationError[],
    routes?: ReadonlySet<string>
  ) {
    // Skip external http/https/mailto links
    if (/^(https?|mailto|ftp):/i.test(url)) {
      return;
    }

    // Split URL and Anchor
    const hashIdx = url.indexOf('#');
    const linkPath = hashIdx !== -1 ? url.substring(0, hashIdx) : url;
    const anchor = hashIdx !== -1 ? url.substring(hashIdx + 1) : null;

    if (containingFile.startsWith(legalContentDir) && linkPath.startsWith('/') && !linkPath.startsWith('//')) {
      const pathname = linkPath.split('?')[0].replace(/\/$/, '') || '/';
      if (!routes?.has(pathname)) {
        errors.push({
          file: containingFile,
          line: lineNum,
          rule: 'Broken Link Target',
          severity: 'ERROR',
          snippet,
          message: `Public page not found: "${pathname}"`,
        });
      }
      return;
    }

    let targetFileRel = containingFile;

    if (linkPath) {
      const resolvedRel = resolveRelativePath(linkPath, containingDir);
      const { status, canonicalPath } = checkPathCasing(workspaceRoot, resolvedRel);

      if (status !== 'FOUND') {
        // Skip links explicitly annotated as deleted/superseded
        if (snippet.toLowerCase().includes('(deleted)') || snippet.toLowerCase().includes('(superseded)')) {
          return;
        }
        errors.push({
          file: containingFile,
          line: lineNum,
          rule: 'Broken Link Target',
          severity: 'ERROR',
          snippet,
          message: status === 'CASE_MISMATCH'
            ? `Referenced path has incorrect casing: "${resolvedRel}" (expected "${canonicalPath}")`
            : `Referenced file does not exist: "${linkPath}" (resolved as: "${resolvedRel}")`,
        });
        return; // File doesn't exist, so no point checking anchor
      }

      targetFileRel = resolvedRel;
    }

    // Check anchor if specified
    if (anchor) {
      // Skip line number range anchors e.g. L123 or L123-L145
      if (/^L\d+(?:-L\d+)?$/.test(anchor)) {
        return;
      }

      const anchors = getFileAnchors(targetFileRel);
      if (!anchors) {
        errors.push({
          file: containingFile,
          line: lineNum,
          rule: 'Broken Link Anchor',
          severity: 'ERROR',
          snippet,
          message: `Could not parse target file for anchor: "${url}"`,
        });
      } else if (!anchors.has(anchor)) {
        errors.push({
          file: containingFile,
          line: lineNum,
          rule: 'Broken Link Anchor',
          severity: 'ERROR',
          snippet,
          message: `Anchor "#${anchor}" not found in target file "${targetFileRel}". Available anchors: ${Array.from(anchors).join(', ')}`,
        });
      }
    }
  }
}
