import { execFileSync } from 'child_process';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { cleanupBranch } from './branch-cleanup';

vi.mock('child_process', () => ({ execFileSync: vi.fn() }));

const exec = vi.mocked(execFileSync);
const head = 'a'.repeat(40);
const merge = 'b'.repeat(40);
const branch = 'chore/verified';
const ref = `refs/heads/${branch}`;
const target = 'refs/remotes/origin/develop';
const merged = {
  baseRefName: 'develop',
  headRefName: branch,
  headRefOid: head,
  isCrossRepository: false,
  mergedAt: '2026-12-02T00:00:00Z',
  mergeCommit: { oid: merge },
};

function fakeGit(options: { unmerged?: boolean; changedRemote?: boolean; squashMismatch?: boolean; remoteOnly?: boolean } = {}) {
  exec.mockImplementation((command, args) => {
    if (command === 'gh') return JSON.stringify({ ...merged, mergedAt: options.unmerged ? null : merged.mergedAt });
    const key = (args as string[]).join(' ');
    if (key === `for-each-ref --format=%(objectname) ${ref}` || key === `rev-parse ${ref}`) return options.remoteOnly ? '' : head;
    if (key === `ls-remote origin ${ref}`) return `${options.changedRemote ? merge : head}\t${ref}`;
    if (key === `merge-base --is-ancestor ${head} ${target}`) throw Object.assign(new Error('squash'), { status: 1 });
    if (key === `rev-parse ${head}^{tree}`) return 'tree';
    if (key === `rev-parse ${merge}^{tree}`) return options.squashMismatch ? 'different' : 'tree';
    if (key === 'rev-parse HEAD' || key === `rev-parse ${target}`) return merge;
    return '';
  });
}

describe('branch cleanup', () => {
  afterEach(() => exec.mockReset());

  it('does not mutate refs on a dry run', () => {
    fakeGit();
    expect(cleanupBranch(branch, { dryRun: true })).toEqual({
      branch, dryRun: true, localPresent: true, remotePresent: true,
    });
    expect(exec.mock.calls.some(([, args]) => ['switch', 'branch', 'push', 'fetch'].includes((args as string[])[0]))).toBe(false);
  });

  it('uses the merged squash tree and a remote lease before deletion', () => {
    fakeGit();
    expect(cleanupBranch(branch)).toMatchObject({ localDeleted: true, remoteDeleted: true });
    expect(exec).toHaveBeenCalledWith('git', ['branch', '-D', '--', branch], expect.anything());
    expect(exec).toHaveBeenCalledWith('git', ['push', `--force-with-lease=${ref}:${head}`, 'origin', `:${ref}`], expect.anything());
  });

  it.each([
    [{ unmerged: true }, 'merged pull request'],
    [{ changedRemote: true }, 'differs from the reviewed'],
    [{ squashMismatch: true }, 'squash result differs'],
    [{ squashMismatch: true, remoteOnly: true }, 'squash result differs'],
  ] as const)('refuses to delete refs when verification fails for %j', (options, error) => {
    fakeGit(options);
    expect(() => cleanupBranch(branch)).toThrow(error);
    expect(exec.mock.calls.some(([, args]) => ['branch', 'push'].includes((args as string[])[0]))).toBe(false);
  });

  it('rejects protected and option-like names without calling Git', () => {
    expect(() => cleanupBranch('develop')).toThrow('protected branch');
    expect(() => cleanupBranch('--all')).toThrow('protected branch');
    expect(exec).not.toHaveBeenCalled();
  });
});
