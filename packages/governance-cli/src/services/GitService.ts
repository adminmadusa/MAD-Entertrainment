import { execSync } from 'child_process';

export interface GitService {
  isWorkingTreeClean(): Promise<boolean>;
  getCurrentBranch(): Promise<string>;
  getChangedFiles(base: string): Promise<string[]>;
  getCommitMessages(base: string): Promise<string[]>;
  createTag(tag: string, message: string): Promise<void>;
  commit(message: string): Promise<void>;
}

export class GitCliService implements GitService {
  constructor(private cwd: string) {}

  private run(cmd: string): string {
    return execSync(cmd, { cwd: this.cwd, encoding: 'utf8' }).trim();
  }

  async getChangedFiles(base: string): Promise<string[]> {
    try {
      const output = this.run(`git diff --name-only ${base}...HEAD`);
      return output.split('\n').map(f => f.trim()).filter(Boolean);
    } catch {
      return [];
    }
  }

  async getCommitMessages(base: string): Promise<string[]> {
    try {
      const output = this.run(`git log --oneline ${base}...HEAD`);
      return output.split('\n').map(l => l.trim()).filter(Boolean);
    } catch {
      return [];
    }
  }

  async isWorkingTreeClean(): Promise<boolean> {
    try {
      const output = this.run('git status --porcelain');
      return output === '';
    } catch {
      return false;
    }
  }

  async getCurrentBranch(): Promise<string> {
    try {
      return this.run('git rev-parse --abbrev-ref HEAD');
    } catch {
      return 'unknown';
    }
  }

  async createTag(tag: string, message: string): Promise<void> {
    this.run(`git tag -a ${tag} -m "${message}"`);
  }

  async commit(message: string): Promise<void> {
    this.run(`git commit -a -m "${message}"`);
  }
}
