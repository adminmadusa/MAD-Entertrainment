import { beforeEach, describe, expect, it, vi } from "vitest";
import * as fs from "fs";
import { execFileSync } from "child_process";
import { CodeQualityValidator } from "./code_quality_validator";

vi.mock("fs", async () => {
  const actual = await vi.importActual<typeof import("fs")>("fs");
  return {
    ...actual,
    existsSync: vi.fn(),
    readFileSync: vi.fn(),
    writeFileSync: vi.fn(),
  };
});

vi.mock("child_process", () => ({ execFileSync: vi.fn() }));

describe("CodeQualityValidator 249-Line Baseline Enforcement", () => {
  let validator: CodeQualityValidator;

  beforeEach(() => {
    validator = new CodeQualityValidator();
    vi.clearAllMocks();
    vi.mocked(fs.existsSync).mockReturnValue(true);
  });

  it("passes when a new service file has exactly 249 lines", async () => {
    const fakeContent = Array(249)
      .fill("export function doWork() {}")
      .join("\n");
    vi.mocked(fs.readFileSync).mockImplementation((path: any) => {
      if (String(path).includes("code_quality_baseline.json")) {
        return JSON.stringify({ entries: {} });
      }
      return fakeContent;
    });

    const result = await validator.run(
      ["apps/server/src/services/new.service.ts"],
      { changedFiles: [] } as any,
    );
    expect(result.success).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it("fails when a new un-baselined service file has 250 lines", async () => {
    const fakeContent = Array(250)
      .fill("export function doWork() {}")
      .join("\n");
    vi.mocked(fs.readFileSync).mockImplementation((path: any) => {
      if (String(path).includes("code_quality_baseline.json")) {
        return JSON.stringify({ entries: {} });
      }
      return fakeContent;
    });

    const result = await validator.run(
      ["apps/server/src/services/new.service.ts"],
      { changedFiles: [] } as any,
    );
    expect(result.success).toBe(false);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].rule).toBe("VAL-QUAL-004");
    expect(result.errors[0].snippet).toContain("Limit: 249 lines");
  });

  it("fails when a new test file has 250 lines", async () => {
    const fakeContent = Array(250).fill('it("test", () => {});').join("\n");
    vi.mocked(fs.readFileSync).mockImplementation((path: any) => {
      if (String(path).includes("code_quality_baseline.json")) {
        return JSON.stringify({ entries: {} });
      }
      return fakeContent;
    });

    const result = await validator.run(
      ["apps/server/src/services/new.service.test.ts"],
      { changedFiles: [] } as any,
    );
    expect(result.success).toBe(false);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].rule).toBe("VAL-QUAL-006");
    expect(result.errors[0].snippet).toContain("Limit: 249 lines");
  });

  const mockLegacy = (lines: number, ceiling = 350) => {
    const fakeContent = Array(lines)
      .fill("export function legacy() {}")
      .join("\n");
    vi.mocked(fs.readFileSync).mockImplementation((path: any) =>
      String(path).includes("code_quality_baseline.json")
        ? JSON.stringify({
            entries: {
              "apps/server/src/services/legacy.service.ts": {
                ruleId: "VAL-QUAL-004",
                lineCount: ceiling,
              },
            },
          })
        : fakeContent,
    );
  };

  it("reports warning without failing build for an unchanged legacy baseline file", async () => {
    mockLegacy(350, 350);
    const result = await validator.run(
      ["apps/server/src/services/legacy.service.ts"],
      { changedFiles: [] } as any,
    );
    expect(result.success).toBe(true);
    expect(result.errors).toHaveLength(0);
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0].message).toContain(
      "[BASELINE] Legacy code quality debt",
    );
  });

  it("passes with warning when a baseline file is modified without line-count growth", async () => {
    mockLegacy(350, 350);
    const result = await validator.run(
      ["apps/server/src/services/legacy.service.ts"],
      { changedFiles: ["apps/server/src/services/legacy.service.ts"] } as any,
    );
    expect(result.success).toBe(true);
    expect(result.errors).toHaveLength(0);
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0].message).toContain(
      "[BASELINE] Legacy code quality debt",
    );
  });

  it("passes with warning when a baseline file is modified and reduced in size", async () => {
    mockLegacy(300, 350);
    const result = await validator.run(
      ["apps/server/src/services/legacy.service.ts"],
      { changedFiles: ["apps/server/src/services/legacy.service.ts"] } as any,
    );
    expect(result.success).toBe(true);
    expect(result.errors).toHaveLength(0);
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0].message).toContain(
      "[BASELINE] Legacy code quality debt",
    );
  });

  it("fails if an unchanged legacy baseline file exceeds its frozen baseline ceiling", async () => {
    mockLegacy(355, 350);
    const result = await validator.run(
      ["apps/server/src/services/legacy.service.ts"],
      { changedFiles: [] } as any,
    );
    expect(result.success).toBe(false);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].message).toContain("Freeze Violation");
  });

  it("fails if a baseline file is modified and exceeds its frozen baseline ceiling", async () => {
    mockLegacy(351, 350);
    const result = await validator.run(
      ["apps/server/src/services/legacy.service.ts"],
      { changedFiles: ["apps/server/src/services/legacy.service.ts"] } as any,
    );
    expect(result.success).toBe(false);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].message).toContain("Freeze Violation");
  });

  it("auto-prunes a baseline entry when a file is brought below 250 lines", async () => {
    const fakeContent = Array(150)
      .fill("export function cleaned() {}")
      .join("\n");
    let writtenData = "";
    vi.mocked(fs.readFileSync).mockImplementation((path: any) => {
      if (String(path).includes("code_quality_baseline.json")) {
        return JSON.stringify({
          entries: {
            "apps/server/src/services/cleaned.service.ts": {
              ruleId: "VAL-QUAL-004",
              lineCount: 350,
            },
          },
        });
      }
      return fakeContent;
    });
    vi.mocked(fs.writeFileSync).mockImplementation((_path: any, data: any) => {
      writtenData = String(data);
    });

    const result = await validator.run(
      ["apps/server/src/services/cleaned.service.ts"],
      { changedFiles: [] } as any,
    );
    expect(result.success).toBe(true);
    expect(result.errors).toHaveLength(0);
    expect(writtenData).toContain('"entries": {}');
  });

  it("blocks an increased ceiling and an exemption for a new file", async () => {
    const path = "scripts/governance/core/code_quality_baseline.json";
    const existing = "apps/web/src/components/Existing.tsx";
    const newFile = "apps/web/src/components/New.tsx";
    const previous = { [existing]: { ruleId: "VAL-QUAL-001", lineCount: 200 } };
    vi.mocked(fs.readFileSync).mockReturnValue(JSON.stringify({ entries: {
      [existing]: { ruleId: "VAL-QUAL-001", lineCount: 201 },
      [newFile]: { ruleId: "VAL-QUAL-001", lineCount: 300 },
    } }));
    vi.mocked(execFileSync).mockImplementation((_command, args) => {
      if ((args as string[])[1].endsWith(path)) return JSON.stringify({ entries: previous });
      throw new Error("missing from base");
    });

    const result = await validator.run([], {
      requiredDocuments: [],
      dependencyMatrix: [],
      baseSha: "a".repeat(40),
      changedFiles: [path],
    });
    expect(result.errors.map(error => error.file)).toEqual([existing, newFile]);
  });

});
