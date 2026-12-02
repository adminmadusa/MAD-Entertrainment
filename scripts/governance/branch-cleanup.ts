#!/usr/bin/env node

import { execFileSync } from 'child_process';
import { resolve } from 'path';

const protectedBranches = new Set(['develop', 'live', 'main', 'master']);
const workspaceRoot = resolve(__dirname, '../..');

interface PullRequest {
  baseRefName: string;
  headRefName: string;
  headRefOid: string;
  isCrossRepository: boolean;
  mergedAt: string | null;
  mergeCommit: { oid: string } | null;
}

interface CleanupOptions {
  dryRun?: boolean;
  skipRemote?: boolean;
  pr?: string;
}

function run(command: string, args: string[]): string {
  return execFileSync(command, args, {
    cwd: workspaceRoot,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

function git(...args: string[]): string {
  return run('git', args);
}

function isAncestor(commit: string, target: string): boolean {
  try {
    git('merge-base', '--is-ancestor', commit, target);
    return true;
  } catch (error) {
    if ((error as { status?: number }).status === 1) return false;
    throw error;
  }
}

export function cleanupBranch(branch: string, options: CleanupOptions = {}) {
  if (branch.startsWith('-') || protectedBranches.has(branch)) {
    throw new Error(`Invalid or protected branch: "${branch}".`);
  }
  git('check-ref-format', `refs/heads/${branch}`);
  if (git('status', '--porcelain')) throw new Error('The working tree must be clean.');
  if (options.pr && !/^\d+$/.test(options.pr)) throw new Error('Use a numeric pull request ID.');

  const pr: PullRequest = JSON.parse(run('gh', [
    'pr', 'view', options.pr ?? branch, '--json',
    'baseRefName,headRefName,headRefOid,isCrossRepository,mergedAt,mergeCommit',
  ]));
  if (!pr.mergedAt || pr.isCrossRepository || pr.headRefName !== branch ||
      pr.baseRefName !== 'develop' || !pr.mergeCommit ||
      !/^[a-f0-9]{40}$/i.test(pr.headRefOid) || !/^[a-f0-9]{40}$/i.test(pr.mergeCommit.oid)) {
    throw new Error('A merged pull request from this branch to develop is required.');
  }

  const ref = `refs/heads/${branch}`;
  const local = git('for-each-ref', '--format=%(objectname)', ref);
  const remote = git('ls-remote', 'origin', ref).split(/\s+/)[0];
  if ((local && local !== pr.headRefOid) || (remote && remote !== pr.headRefOid)) {
    throw new Error('A branch tip differs from the reviewed pull request head.');
  }

  if (!options.dryRun) git('fetch', '--prune', 'origin');

  const target = 'refs/remotes/origin/develop';
  if (!isAncestor(pr.mergeCommit.oid, target)) {
    throw new Error('The pull request merge commit is absent from origin/develop.');
  }
  const reviewedTip = local || remote;
  const mergedByAncestry = !reviewedTip || isAncestor(reviewedTip, target);
  if (!mergedByAncestry && git('rev-parse', `${reviewedTip}^{tree}`) !== git('rev-parse', `${pr.mergeCommit.oid}^{tree}`)) {
    throw new Error('The squash result differs from the reviewed tree.');
  }

  if (options.dryRun) return { branch, dryRun: true, localPresent: Boolean(local), remotePresent: Boolean(remote) };

  git('switch', 'develop');
  git('merge', '--ff-only', target);
  if (git('status', '--porcelain') || git('rev-parse', 'HEAD') !== git('rev-parse', target)) {
    throw new Error('The working tree must be clean and develop must match origin/develop.');
  }
  if (local && git('rev-parse', ref) !== local) throw new Error('The local branch changed during verification.');
  if (local) git('branch', mergedByAncestry ? '-d' : '-D', '--', branch);

  const deleteRemote = Boolean(remote && !options.skipRemote);
  if (deleteRemote) git('push', `--force-with-lease=${ref}:${remote}`, 'origin', `:${ref}`);
  git('fetch', '--prune', 'origin');
  return { branch, dryRun: false, localDeleted: Boolean(local), remoteDeleted: deleteRemote };
}

if (require.main === module) {
  const [branch, ...args] = process.argv.slice(2);
  if (!branch || branch === '--help' || branch === '-h') {
    console.log('Usage: pnpm governance:branch-cleanup <branch> [--pr <number>] [--dry-run] [--skip-remote]');
    process.exitCode = Number(!branch);
  } else {
    try {
      const prOption = args.indexOf('--pr');
      if (prOption >= 0 && !args[prOption + 1]) throw new Error('--pr requires a pull request number.');
      console.log(cleanupBranch(branch, {
        pr: prOption >= 0 ? args[prOption + 1] : undefined,
        dryRun: args.includes('--dry-run'),
        skipRemote: args.includes('--skip-remote'),
      }));
    } catch (error) {
      console.error(error instanceof Error ? error.message : String(error));
      process.exitCode = 1;
    }
  }
}
