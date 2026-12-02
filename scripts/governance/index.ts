import { readdirSync, statSync, existsSync, readFileSync, writeFileSync, mkdirSync } from 'fs';
import { resolve, join, relative, dirname } from 'path';
import { execFileSync, execSync } from 'child_process';
import { MetadataProvider } from './core/metadata';
import { ConsoleReporter } from './core/reporter';
import { JsonReporter } from './reports/json_reporter';
import { GitHubActionsReporter } from './reports/github_reporter';

// Import Execution Engine
import { ExecutionEngine } from './core/execution_engine';
import { ValidatorRegistry } from './core/validator_registry';
import { AuditEngine } from './core/audit_engine';
import { StatelessViolation } from './core/types';
import { persistenceStats } from './core/json_utils';

import { RuleRegistry } from './rules/registry';
import { AdrValidator } from './validators/adr_validator';

const workspaceRoot = resolve(__dirname, '../..');

function getAllMarkdownFiles(workspaceRoot: string): string[] {
  const markdownFiles = new Set<string>();
  try {
    const tracked = execSync('git ls-files "*.md"', { cwd: workspaceRoot, encoding: 'utf8' })
      .split('\n')
      .map(f => f.trim())
      .filter(Boolean);
    const untracked = execSync('git ls-files --others --exclude-standard "*.md"', { cwd: workspaceRoot, encoding: 'utf8' })
      .split('\n')
      .map(f => f.trim())
      .filter(Boolean);

    for (const f of [...tracked, ...untracked]) {
      if (!f.startsWith('node_modules/') && !f.startsWith('.governance/') && !f.startsWith('scratch/')) {
        markdownFiles.add(f);
      }
    }
  } catch (err) {
    const scan = (dir: string) => {
      const items = readdirSync(dir);
      for (const item of items) {
        if (['node_modules', '.git', '.next', '.governance', 'dist', '.turbo', 'coverage', 'scratch'].includes(item)) {
          continue;
        }
        const full = join(dir, item);
        let stats;
        try {
          stats = statSync(full);
        } catch {
          continue;
        }
        if (stats.isDirectory()) {
          scan(full);
        } else if (item.endsWith('.md')) {
          markdownFiles.add(relative(workspaceRoot, full));
        }
      }
    };
    scan(workspaceRoot);
  }
  return Array.from(markdownFiles).sort();
}

function getGitDiff(): { files: string[]; base?: string } {
  const list = (args: string[]) => execFileSync('git', args, {
    cwd: workspaceRoot,
    encoding: 'utf8',
  }).split('\0').filter(Boolean);

  const configuredBase = process.env.GOVERNANCE_BASE_SHA;
  const base = configuredBase && !/^0+$/.test(configuredBase) ? configuredBase : undefined;
  if (base && !/^[0-9a-f]{40}$/i.test(base)) throw new Error("Invalid governance base commit.");
  try {
    const committed = base
      ? list(['diff', '--no-renames', '--name-only', '-z', `${base}...HEAD`, '--'])
      : [];
    const files = [...new Set([
      ...committed,
      ...list(['diff', '--no-renames', '--name-only', '-z', 'HEAD', '--']),
      ...list(['ls-files', '--others', '--exclude-standard', '-z']),
    ])];
    return { files, base };
  } catch (error) {
    if (base) throw new Error("Could not resolve the governance base commit.", { cause: error });
    return { files: [] };
  }
}

function getGitRef(flag: string): string {
  try {
    return execFileSync('git', ['rev-parse', flag, 'HEAD'], {
      cwd: workspaceRoot, encoding: 'utf8',
    }).trim();
  } catch {
    return 'unknown';
  }
}

async function run() {
  const globalStartTime = Date.now();

  if (process.argv.includes('--adr-index')) {
    const result = await new AdrValidator().run([], undefined, rows => console.log(rows.join('\n')));
    for (const issue of result.errors) console.error(`${issue.file}: ${issue.message}`);
    process.exitCode = Number(!result.success);
    return;
  }


  const updateHistory = process.argv.includes('--update-history');
  if (updateHistory || process.env.GITHUB_ACTIONS !== 'true') {
    const historyPath = resolve(workspaceRoot, '.governance/baselines/historical-files.json');
    let gitFiles: string[] = [];
    try {
      gitFiles = execFileSync('git', ['log', '--all', '--format=', '--name-only'], {
        cwd: workspaceRoot, encoding: 'utf8', maxBuffer: 10 * 1024 * 1024,
      }).split('\n').filter(file => file && !/^(node_modules|\.governance|scratch)\//.test(file));
    } catch (error) {
      if (updateHistory) throw error;
    }

    const history = [...new Set([...gitFiles, ...getAllMarkdownFiles(workspaceRoot)])].sort();
    let previous: string[] = [];
    if (existsSync(historyPath)) {
      try {
        const saved: unknown = JSON.parse(readFileSync(historyPath, 'utf8'));
        if (Array.isArray(saved)) previous = saved;
      } catch {
        // Rebuild an unreadable local cache from Git.
      }
    }
    const known = new Set(previous);
    if (updateHistory || history.some(file => !known.has(file))) {
      mkdirSync(dirname(historyPath), { recursive: true });
      writeFileSync(historyPath, JSON.stringify(history, null, 2), 'utf8');
      console.log(`Updated local historical baseline (${history.length} entries).`);
    }
    if (updateHistory) return;
  }

  console.log('🔍 Initializing Governance Metadata Provider...');
  const metadataProvider = new MetadataProvider();
  const metadata = metadataProvider.getMetadata();

  const isIncremental = process.argv.includes('--incremental');
  const { files: changedFiles, base } = getGitDiff();
  metadata.changedFiles = changedFiles;
  metadata.baseSha = base;

  // Initialize Audit Engine
  const auditEngine = new AuditEngine();
  metadata.knowledgeGraph = auditEngine.getKnowledgeGraph();

  // 1. Retrieve all indexed repository files from the KnowledgeGraph (SSOT traversal)
  const graph = auditEngine.getKnowledgeGraph();
  const indexedFiles = graph.getIndexedFiles().sort();

  // 2. Parse CLI filters
  const args = process.argv;
  const getMultiArg = (flag: string): string[] => {
    const list: string[] = [];
    for (let i = 0; i < args.length; i++) {
      if (args[i] === flag && i + 1 < args.length) {
        list.push(args[i + 1]);
      }
    }
    return list;
  };

  const filters: {
    rules?: string[];
    categories?: string[];
    validators?: string[];
    owners?: string[];
    severities?: string[];
    enabledOnly?: boolean;
  } = {};

  const rulesFilter = getMultiArg('--rule');
  if (rulesFilter.length > 0) filters.rules = rulesFilter;

  const categoriesFilter = getMultiArg('--category');
  if (categoriesFilter.length > 0) filters.categories = categoriesFilter;

  const validatorsFilter = getMultiArg('--validator');
  if (validatorsFilter.length > 0) filters.validators = validatorsFilter;

  const ownersFilter = getMultiArg('--owner');
  if (ownersFilter.length > 0) filters.owners = ownersFilter;

  const severitiesFilter = getMultiArg('--severity');
  if (severitiesFilter.length > 0) filters.severities = severitiesFilter;

  if (args.includes('--enabled-only')) {
    filters.enabledOnly = true;
  }
  if (args.includes('--disabled')) {
    filters.enabledOnly = false;
  }

  let filesToScan = [...new Set([...indexedFiles, ...getAllMarkdownFiles(workspaceRoot)])].sort();
  if (isIncremental && changedFiles.length > 0) {
    console.log(`🎯 Incremental scan enabled. Detected ${changedFiles.length} modified files.`);
    const affected = graph.getAffectedConsumers(changedFiles);
    filesToScan = filesToScan.filter(f => affected.has(f) || changedFiles.includes(f));
    console.log(`🎯 Downstream PR scope: Scanning ${filesToScan.length} files.`);
  }

  console.log(`📂 Discovered ${filesToScan.length} files to validate.`);

  console.log('🚀 Running Governance Rule Execution Engine...');
  const plannerStart = Date.now();
  const report = await ExecutionEngine.execute(filesToScan, metadata, filters);
  const plannerDurationMs = Date.now() - plannerStart;

  // Print Performance Timing structure if --performance is passed
  if (args.includes('--performance')) {
    console.log('\n==================================================');
    console.log('⏱️   Validator Performance Metrics');
    console.log('==================================================');
    console.log(`Planner duration:                ${plannerDurationMs}ms`);
    for (const m of report.metrics) {
      console.log(`${m.validatorId.padEnd(32)}: ${m.durationMs}ms (files: ${m.filesProcessed}, heap delta: ${Math.round(m.memoryDeltaBytes / 1024)}KB)`);
    }
    if (report.cacheMetrics) {
      const cm = report.cacheMetrics;
      const totalContent = cm.fileContentHits + cm.fileContentMisses;
      const totalAST = cm.astHits + cm.astMisses;
      const contentRate = totalContent > 0 ? ((cm.fileContentHits / totalContent) * 100).toFixed(1) : '0.0';
      const astRate = totalAST > 0 ? ((cm.astHits / totalAST) * 100).toFixed(1) : '0.0';
      console.log('--------------------------------------------------');
      console.log(`File Content Cache Hits/Misses  : ${cm.fileContentHits} / ${cm.fileContentMisses} (${contentRate}% hits)`);
      console.log(`AST Parser Cache Hits/Misses    : ${cm.astHits} / ${cm.astMisses} (${astRate}% hits)`);
    }
    console.log('==================================================\n');
  }

  // Compile all violations to StatelessViolation shape
  const statelessViolations: StatelessViolation[] = [];
  const results = report.results;

  for (const result of report.results) {
    const allErrors = [...result.errors, ...result.warnings];
    const def = ValidatorRegistry.getValidator(result.name) ||
                ValidatorRegistry.getAllValidators().find(v => v.name === result.name);

    const construct = def?.id === 'DeadAssetDuplicateValidator' ||
                      def?.id === 'UIDesignValidator' ||
                      def?.id === 'AccessibilityValidator' ||
                      def?.id === 'UXStateValidator' ||
                      def?.id === 'SharedComponentValidator' ? 'UIElement' : 'Document';

    for (const error of allErrors) {
      let finalConfidence = 1.0;
      const rule = RuleRegistry.getRule(error.rule);
      if (rule) {
        finalConfidence = rule.confidence;
      } else {
        if (def?.id === 'UIDesignValidator' || def?.id === 'SharedComponentValidator' || def?.id === 'DeadAssetDuplicateValidator') {
          finalConfidence = 0.9;
        }
        if (def?.id === 'AccessibilityValidator') {
          finalConfidence = error.rule === 'VAL-UI-002' || error.rule === 'VAL-UI-003' ? 1.0 : 0.9;
        }
      }
      statelessViolations.push({
        rule: error.rule,
        path: error.file,
        construct,
        line: error.line,
        snippet: error.snippet,
        message: error.message,
        confidence: finalConfidence,
      });
    }
  }

  // 4. Run State and Lifecycle Reconciliation
  console.log('🧠 Running Audit Intelligence Engine...');
  // Sort statelessViolations deterministically before executing the engine
  statelessViolations.sort((a, b) => {
    if (a.path !== b.path) return a.path.localeCompare(b.path);
    if (a.rule !== b.rule) return a.rule.localeCompare(b.rule);
    if ((a.construct || '') !== (b.construct || '')) {
      return (a.construct || '').localeCompare(b.construct || '');
    }
    if (a.line !== b.line) return (a.line || 0) - (b.line || 0);
    return (a.message || '').localeCompare(b.message || '');
  });
  const engineResult = auditEngine.execute(statelessViolations, {
    isIncremental,
    writeMarkdownReports: process.argv.includes("--markdown-reports"),
    changedFiles,
    scannedFiles: filesToScan,
    branchName: getGitRef("--abbrev-ref"),
    commitSha: getGitRef("--short"),
    validatorTimeMs: report.totalExecutionTimeMs,
  });

  const globalTotalTimeMs = Date.now() - globalStartTime;

  ConsoleReporter.report(results);

  // Write JSON report
  const reportContent = JsonReporter.report(results, globalTotalTimeMs);

  // Run GitHub Actions Reporter if running in CI
  let gatingSuccess = true;
  if (process.env.GITHUB_ACTIONS === 'true') {
    const ghaResult = GitHubActionsReporter.report(results, reportContent);
    if (!ghaResult.success) {
      console.error(`❌ CI Enforcement Failed: ${ghaResult.failureReason}`);
      gatingSuccess = false;
    }
  }

  console.log(`\n⚖️ Gating Evaluation Action: ${engineResult.gatingAction}`);

  // Print persistence statistics only for performance investigations.
  if (process.argv.includes("--performance")) {
    console.log('\n==================================================');
    console.log('💾   Persistence Summary Statistics');
    console.log('==================================================');
    console.log(`JSON files examined:             ${persistenceStats.examined}`);
    console.log(`JSON files written:              ${persistenceStats.written}`);
    console.log(`JSON files skipped:              ${persistenceStats.skipped}`);
    console.log(`Snapshot files written:          ${persistenceStats.snapshotWritten}`);
    console.log(`Finding files written:           ${persistenceStats.findingWritten}`);
    console.log(`Cache files written:             ${persistenceStats.cacheWritten}`);
    console.log(`Trend files written:             ${persistenceStats.trendWritten}`);
    console.log('==================================================\n');
  }

  // Gating decision
  if (!engineResult.success || !gatingSuccess) {
    console.error('\n❌ Governance audit failed. Check the details above.');
    process.exit(1);
  }

  console.log('\n✅ Governance audit passed successfully!');
  process.exit(0);
}

run().catch((err) => {
  console.error('💥 Orchestrator encountered a fatal error:', err);
  process.exit(1);
});
