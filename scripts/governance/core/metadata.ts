// scripts/governance/core/metadata.ts

import { resolve, relative } from 'path';
import { GovernanceMetadata } from './types';
import { governanceConfig } from './governance.config';

const workspaceRoot = resolve(__dirname, '../../..');

/**
 * Helper to clean and decode link paths, returning them relative to workspace root.
 */
export function resolveRelativePath(url: string, baseDir: string = workspaceRoot): string {
  try {
    const decoded = decodeURIComponent(url);
    if (decoded.startsWith('file:///')) {
      // Strip 'file://' prefix to get the absolute path
      const absolutePath = decoded.substring(7);
      return relative(workspaceRoot, absolutePath);
    }
    // Handle standard relative paths
    if (decoded.startsWith('.') || !decoded.includes('://')) {
      const absolutePath = resolve(baseDir, decoded);
      return relative(workspaceRoot, absolutePath);
    }
  } catch (err) {
    // Ignore URL decode errors for external urls
  }
  return url;
}

/**
 * Parses markdown link structures like [text](url)
 */
export function extractLinks(text: string, baseDir: string = workspaceRoot): { text: string; path: string }[] {
  const links: { text: string; path: string }[] = [];
  const linkRegex = /\[([^\]]+)\]\(([^)]+)\)/g;
  let match;
  while ((match = linkRegex.exec(text)) !== null) {
    const linkText = match[1].trim();
    const linkUrl = match[2].trim();
    if (!linkUrl.startsWith('http://') && !linkUrl.startsWith('https://')) {
      links.push({
        text: linkText,
        path: resolveRelativePath(linkUrl, baseDir),
      });
    }
  }
  return links;
}

/** Provides the document policy consumed by the existing validators. */
export class MetadataProvider {
  public getMetadata(): GovernanceMetadata {
    const policy = Object.entries(governanceConfig.documentationGovernance.requiredDocuments);
    return {
      requiredDocuments: policy.map(([document]) => document),
      dependencyMatrix: policy.map(([document, rule]) => ({ document, dependsOn: rule.dependsOn })),
      ownershipMatrix: policy.map(([document, rule]) => ({
        document,
        ownerRole: rule.ownerRole,
        reviewCycle: rule.reviewCycle,
      })),
    };
  }
}

/**
 * Helper to parse a metadata block from a markdown string.
 */
export function parseMarkdownMetadata(content: string): Record<string, any> | null {
  const lines = content.split(/\r?\n/);
  const metadataLines: string[] = [];
  let inMetadataBlock = false;
  let foundMetadata = false;

  for (let i = 0; i < Math.min(lines.length, 50); i++) {
    const line = lines[i].trim();

    if (line.toLowerCase() === '## metadata') {
      inMetadataBlock = true;
      foundMetadata = true;
      continue;
    }

    if (inMetadataBlock) {
      if (line.startsWith('---') || (line !== '' && !line.startsWith('-') && !line.startsWith('*') && !line.includes(':') && !/^\s+/.test(lines[i]))) {
        break;
      }
      metadataLines.push(lines[i]);
    } else {
      if (i < 20 && (line.startsWith('- **') || line.startsWith('**') || line.startsWith('-') || /^[a-zA-Z\s\-]+:/.test(line))) {
        foundMetadata = true;
        metadataLines.push(lines[i]);
      } else if (line.startsWith('---') && i > 0) {
        break;
      }
    }
  }

  if (!foundMetadata || metadataLines.length === 0) {
    return null;
  }

  const metadata: Record<string, any> = {};
  let currentKey: string | null = null;

  for (const line of metadataLines) {
    const keyMatch = /^[-*\s]*\*\*?([a-zA-Z\s\-]+)\*\*?:\s*(.*)/.exec(line) || /^[-*\s]*([a-zA-Z\s\-]+):\s*(.*)/.exec(line);

    if (keyMatch) {
      const rawKey = keyMatch[1].trim();
      const value = keyMatch[2].trim();
      const normKey = rawKey.toLowerCase().replace(/[\s_\-]/g, '');
      currentKey = normKey;

      if (normKey === 'lastupdated' || normKey === 'lastreviewed' || normKey === 'date') {
        metadata['lastUpdated'] = value;
        metadata['lastReviewed'] = value;
        metadata['date'] = value;
      } else {
        metadata[normKey] = value;
      }
      continue;
    }

    if (currentKey === 'relateddocuments') {
      const listItemMatch = /^\s*[-*]\s+(.*)/.exec(line);
      if (listItemMatch) {
        if (!Array.isArray(metadata['relateddocuments'])) {
          metadata['relateddocuments'] = [];
        }
        metadata['relateddocuments'].push(listItemMatch[1].trim());
      }
    }
  }

  return {
    owner: metadata['owner'] || metadata['authors'] || metadata['author'],
    status: metadata['status'],
    version: metadata['version'],
    lastUpdated: metadata['lastupdated'] || metadata['lastUpdated'],
    lastReviewed: metadata['lastreviewed'] || metadata['lastReviewed'],
    date: metadata['date'],
    reviewCycle: metadata['reviewcycle'],
    relatedDocuments: metadata['relateddocuments']
  };
}
