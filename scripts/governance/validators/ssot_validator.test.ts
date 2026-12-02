// scripts/governance/validators/ssot_validator.test.ts
import { describe, it, expect, vi } from 'vitest';
import * as fs from 'fs';
import { SsotValidator } from './ssot_validator';
import { governanceConfig } from '../core/governance.config';

vi.mock('fs', () => ({
  existsSync: vi.fn(),
  readFileSync: vi.fn(),
}));

const policies = Object.entries(governanceConfig.documentationGovernance.requiredDocuments);

describe('SsotValidator', () => {
  const validator = new SsotValidator();

  it('should pass on complete and correct SSOT documents', async () => {
    vi.mocked(fs.existsSync).mockReturnValue(true);
    vi.mocked(fs.readFileSync).mockImplementation((path) => {
      const fullPath = typeof path === 'string' ? path : '';
      const policy = policies.find(([name]) => fullPath.endsWith('/' + name))?.[1];
      if (!policy) throw new Error(`Unrecognized document: ${fullPath}`);
      const owner = policy.ownerRole;
      const sectionStrings = policy.sections.map(section => `## ${section}`).join('\n');

      return `
# Title
- **Status**: Active
- **Owner**: ${owner}
- **Version**: 1.0
- **Review Cycle**: Annual
- **Last Updated**: 2026-07-03

${sectionStrings}
`;
    });

    const result = await validator.run([], { requiredDocuments: [], dependencyMatrix: [] });
    expect(result.errors.length).toBe(0);
  });

  it('should detect missing SSOT documents', async () => {
    vi.mocked(fs.existsSync).mockReturnValue(false);

    const result = await validator.run([], { requiredDocuments: [], dependencyMatrix: [] });
    expect(result.success).toBe(false);
    expect(result.errors.some(e => e.rule === 'Missing SSOT Document')).toBe(true);
  });

  it('should detect missing document owners', async () => {
    vi.mocked(fs.existsSync).mockReturnValue(true);
    vi.mocked(fs.readFileSync).mockReturnValue(`
# Title
- **Status**: Active
- **Version**: 1.0
- **Review Cycle**: Annual
- **Last Updated**: 2026-07-03
`);

    const result = await validator.run([], { requiredDocuments: [], dependencyMatrix: [] });
    expect(result.success).toBe(false);
    expect(result.errors.some(e => e.rule === 'Missing SSOT Owner')).toBe(true);
  });
});
