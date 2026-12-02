// scripts/governance/validators/code_quality_validator.ts
import { execFileSync } from "child_process";
import { existsSync, readFileSync, writeFileSync } from "fs";
import { normalize, resolve } from "path";

import { governanceConfig } from "../core/governance.config";
import {
  GovernanceMetadata,
  ValidationError,
  ValidationResult,
} from "../core/types";
import { GovernanceValidator } from "../core/validator";
import { classifyCodeFile } from "./helpers/code_quality_classifier";

const workspaceRoot = resolve(__dirname, "../../..");
const baselinePath = "scripts/governance/core/code_quality_baseline.json";
const baselineFile = resolve(workspaceRoot, baselinePath);

interface BaselineEntry {
  ruleId: string;
  lineCount: number;
}

export class CodeQualityValidator implements GovernanceValidator {
  readonly name = "CodeQualityValidator";

  private loadBaseline(): { entries: Record<string, BaselineEntry>; raw: any } {
    try {
      const raw = JSON.parse(readFileSync(baselineFile, "utf-8"));
      return { entries: raw.entries || {}, raw };
    } catch {
      return { entries: {}, raw: { entries: {} } };
    }
  }

  private addIssue(
    list: ValidationError[],
    file: string,
    rule: string,
    severity: "ERROR" | "WARNING",
    message: string,
    snippet: string,
  ): void {
    list.push({ file, rule, severity, message, line: 1, snippet });
  }

  private checkBaseline(
    entries: Record<string, BaselineEntry>,
    base: string,
    errors: ValidationError[],
  ): void {
    const readAtBase = (path: string) => execFileSync('git', ['show', `${base}:${path}`], {
      cwd: workspaceRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
    });
    const previous: Record<string, BaselineEntry> = JSON.parse(readAtBase(baselinePath)).entries;
    for (const [file, entry] of Object.entries(entries)) {
      const old = previous[file];
      let ceiling = old?.lineCount;
      if (ceiling === undefined) {
        try {
          ceiling = readAtBase(file).split('\n').length;
        } catch {
          ceiling = 0;
        }
      }
      if (entry.lineCount > ceiling || (old && old.ruleId !== entry.ruleId)) {
        this.addIssue(errors, file, entry.ruleId, 'ERROR',
          'The baseline may not increase an existing ceiling or exempt a new file.',
          `Base ceiling: ${ceiling} lines`);
      }
    }
  }

  public async run(
    files: string[],
    meta: GovernanceMetadata,
  ): Promise<ValidationResult> {
    const errors: ValidationError[] = [];
    const warnings: ValidationError[] = [];
    const startTime = Date.now();
    const config = governanceConfig.codeQuality;
    if (!config) {
      return {
        name: this.name,
        success: true,
        errors: [],
        warnings: [],
        statistics: {},
        executionTimeMs: 0,
      };
    }

    const { thresholds, exceptions = [], enforcement } = config;
    const now = new Date();
    const exceptionMap = new Map(
      exceptions.map((e) => [normalize(e.filePath).replace(/\\/g, "/"), e]),
    );
    const { entries: baseline, raw } = this.loadBaseline();
    const changedFiles = new Set((meta?.changedFiles ?? []).map(file => normalize(file).replace(/\\/g, "/")));
    if (meta?.baseSha && changedFiles.has(baselinePath)) {
      this.checkBaseline(baseline, meta.baseSha, errors);
    }
    let baselinePruned = false;
    const excluded = new Set(
      (governanceConfig.scanScope.excludedPaths || [])
        .filter((p) => p !== "scripts/governance")
        .map((p) => normalize(p).replace(/\\/g, "/")),
    );

    for (const relPath of files) {
      const normPath = normalize(relPath).replace(/\\/g, "/");
      if (
        Array.from(excluded).some(
          (x) => normPath.startsWith(x) || normPath.includes(`/${x}/`),
        )
      )
        continue;
      if (!/\.(ts|tsx)$/.test(normPath)) continue;

      const fullPath = resolve(workspaceRoot, relPath);
      if (!existsSync(fullPath)) continue;

      let content: string;
      try {
        content = readFileSync(fullPath, "utf-8");
      } catch {
        continue;
      }

      const lineCount = content.split("\n").length;
      const classification = classifyCodeFile(normPath, thresholds);
      if (!classification) continue;

      const { ruleId, limit, label } = classification;
      const exc = exceptionMap.get(normPath);
      const baselineEntry = baseline[normPath];
      const isChanged = changedFiles.has(normPath);

      // 1. Explicit in-memory exception handling
      if (exc && exc.ruleId === ruleId) {
        if (now > new Date(exc.expiresAt)) {
          this.addIssue(
            errors,
            relPath,
            ruleId,
            "ERROR",
            `Code Quality Exception Expired! File "${relPath}" (${lineCount} lines) expired ${exc.expiresAt}. Owner: ${exc.owner}.`,
            `Ceiling: ${exc.maxLinesCeiling} lines`,
          );
        } else if (lineCount > exc.maxLinesCeiling) {
          this.addIssue(
            errors,
            relPath,
            ruleId,
            "ERROR",
            `Code Quality Freeze Violation! File "${relPath}" (${lineCount} lines) > ceiling ${exc.maxLinesCeiling}.`,
            `Ceiling: ${exc.maxLinesCeiling} lines`,
          );
        }
        continue;
      }

      // 2. Tracked baseline handling
      if (baselineEntry && lineCount <= limit) {
        delete baseline[normPath];
        baselinePruned = true;
      } else if (lineCount > limit) {
        if (baselineEntry) {
          if (lineCount > baselineEntry.lineCount) {
            this.addIssue(
              errors,
              relPath,
              ruleId,
              "ERROR",
              `Code Quality Freeze Violation! File "${relPath}" (${lineCount} lines) > baseline ceiling ${baselineEntry.lineCount}.`,
              `Baseline ceiling: ${baselineEntry.lineCount}`,
            );
          } else {
            this.addIssue(
              warnings,
              relPath,
              ruleId,
              "WARNING",
              `[BASELINE] Legacy code quality debt: "${relPath}" has ${lineCount} lines (Ceiling: ${baselineEntry.lineCount}, Target: ${limit} lines)${isChanged ? " [modified within ceiling]" : ""}. Tracked in code_quality_baseline.json.`,
              `Ceiling: ${baselineEntry.lineCount}`,
            );
          }
        } else {
          const isWarn =
            enforcement[ruleId as keyof typeof enforcement] === "WARN";
          this.addIssue(
            isWarn ? warnings : errors,
            relPath,
            ruleId,
            isWarn ? "WARNING" : "ERROR",
            `${label} file size limit exceeded: "${relPath}" has ${lineCount} lines (Maximum allowed: ${limit} lines). Decompose this file into modular units.`,
            `Limit: ${limit} lines`,
          );
        }
      }

      // Check VAL-QUAL-008: State & Hook Overload in UI Components
      if (classification.ruleId === "VAL-QUAL-001") {
        const stateCount = (content.match(/\buseState\s*\(/g) || []).length;
        const effectCount = (content.match(/\buseEffect\s*\(/g) || []).length;
        const totalHooks = stateCount + effectCount;
        if (totalHooks > thresholds.maxStateHooks && !exc && !baselineEntry) {
          this.addIssue(
            warnings,
            relPath,
            "VAL-QUAL-008",
            "WARNING",
            `Single Responsibility Warning: Component "${relPath}" declares ${totalHooks} state/effect hooks (${stateCount} useState, ${effectCount} useEffect).`,
            `Recommended max: ${thresholds.maxStateHooks}`,
          );
        }
      }
    }

    if (baselinePruned) {
      try {
        raw.entries = baseline;
        raw.updatedAt = new Date().toISOString();
        writeFileSync(baselineFile, JSON.stringify(raw, null, 2), "utf-8");
      } catch {}
    }

    return {
      name: this.name,
      success: errors.length === 0,
      errors,
      warnings,
      statistics: { totalFilesEvaluated: files.length },
      executionTimeMs: Date.now() - startTime,
    };
  }
}
