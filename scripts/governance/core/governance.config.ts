// scripts/governance/core/governance.config.ts

export const governanceConfig = {
  /**
   * SCAN SCOPE BOUNDARIES
   *
   * These settings define which paths are excluded from governance scanning.
   * All validators MUST read from this configuration — no path logic should
   * be hardcoded inside individual validator files.
   *
   * Any change to these exclusions requires Architecture Review Board approval
   * and a rationale comment explaining why the path is outside governance scope.
   *
   * excludedPaths:
   *   Paths excluded from ALL governance validation (knowledge graph indexing,
   *   hygiene rules, architecture rules, UI rules). These are developer tooling
   *   directories that are not production application code.
   *
   *   - 'scripts/governance': The governance engine itself. Its TypeScript files
   *     predate the import hygiene rules (VAL-HYG-001/003) it enforces. Scanning
   *     it creates 183 false-positive self-violations. Compliance will be addressed
   *     in a dedicated hygiene pass once rules stabilise.
   *   - '.agents': AI agent skill definitions and workflow files. Developer tooling,
   *     not production source code. Subject to its own review model.
   *
   * documentationExclusions:
   *   Paths excluded ONLY from documentation-specific rules: ownership metadata
   *   requirements (Missing Document Owner), orphan detection (VAL-DOC-007), and
   *   freshness SLA checks. These paths contain archival or non-documentation content
   *   that must remain in the repository for reference but should not be required to
   *   satisfy active documentation governance standards.
   *
   *   - 'docs/archive': Historical audit records and branch-cleanup reports.
   *     Kept for compliance reference only. Requiring owner metadata and entrypoint
   *     links on closed audit documents adds noise without operational value.
   *   - 'apps/web/src/content/legal': Application legal content pages (ToS, Privacy).
   *     These are website content files served at runtime, not repository documentation.
   */
  scanScope: {
    startupConfigModules: ['apps/server/src/config/env.ts'],
    excludedPaths: [
      "scripts/governance",
      ".agents",
      "docs/archive",
      // git-mcp: Gitignored, untracked third-party Remix/Cloudflare subproject.
      // Its components, hooks, and assets are not part of any MAD production workspace
      // and must not participate in dead-code detection. 0 tracked files.
      "git-mcp",
      // tmp: Scratch directory used for ad-hoc local testing scripts. Not production code.
      "tmp",
      // tests/ui-governance: Runtime browser test harness (Playwright). Its utility
      // files are imported by the test runner process, not by the application bundles.
      // The dead-asset BFS from app entry points correctly classifies them as unreachable.
      "tests/ui-governance",
    ] as string[],
    documentationExclusions: [
      "docs/archive",
      // openspec/changes/archive: Completed and archived OpenSpec design documents.
      // These may contain file:// IDE deep-links written during the design phase
      // (VAL-DOC-001) that are intentionally historical. Enforcing path hygiene
      // on closed design specs adds noise without operational value.
      "openspec/changes/archive",
      "apps/web/src/content/legal",
    ] as string[],
    /**
     * deadCodeExclusions:
     *   Files excluded from the dead-asset BFS reachability check (VAL-UI-014).
     *   These files ARE actively used at runtime, but are referenced outside the
     *   BFS traversal scope (e.g., via Next.js config, framework plugin APIs, or
     *   runtime-only entry points that are correctly skipped as config files).
     *
     *   - 'apps/web/src/utils/image-loader.ts': Next.js custom image loader.
     *     Referenced by `next.config.ts` via the `loader` option. BFS skips
     *     next.config.ts (isConfig=true), making this file falsely unreachable.
     *   - 'apps/server/src/utils/zeptomail.ts': ZeptoMail HTTP transport.
     *     Consumed by `email.ts` and covered by its own test file. Classified as
     *     dead only when BFS traversal from server entry points does not reach
     *     the email module through the current graph snapshot.
     */
    deadCodeExclusions: [
      "apps/web/src/utils/image-loader.ts",
      "apps/server/src/utils/zeptomail.ts",
      "brand/logo.png",
      "brand/logo.webp",
      "brand/logo-128.png",
      "brand/logo-64.png",
      "brand/email-logo.png",
      "brand/pdf-logo.png",
      "icon-192.png",
      "icon-512.png",
      "apple-touch-icon.png",
      "favicon-16x16.png",
      "favicon-32x32.png",
    ] as string[],
    performanceExclusions: [
      "/email/templates/",
      "email/templates/",
      "apps/server/src/app.ts",
      "next-env.d.ts",
    ] as string[],
  },

  sharedComponentScopes: ["apps/admin", "apps/web"],
  sharedComponentEnforcement: {
    ignoreFiles: [
      "**/AdminShell.tsx",
      "**/AdminSidebar.tsx",
      "**/MobileNavigation.tsx",
    ],
    fieldExemptions: ["apps/admin/src/app/events/new/_components/Field.tsx"],
  },
  documentationGovernance: {
    requiredDocuments: {
      'README.md': { ownerRole: 'Documentation Owner', reviewCycle: 'Ongoing', sections: ['Overview', 'Getting Started'], dependsOn: [] },
      'AGENTS.md': { ownerRole: 'Repository Governance Owner', reviewCycle: 'Quarterly', sections: ['Responsibilities', 'Workflow'], dependsOn: ['GOVERNANCE.md'] },
      'ARCHITECTURE.md': { ownerRole: 'Repository Architecture', reviewCycle: 'Bi-annual', sections: ['Package Responsibilities', 'System Data Flows', 'API contracts', 'Data and integrations'], dependsOn: ['GOVERNANCE.md'] },
      'PRODUCT.md': { ownerRole: 'Product Owner', reviewCycle: 'Ongoing', sections: ['Customer experience', 'Booking and payments', 'Refunds'], dependsOn: [] },
      'DESIGN.md': { ownerRole: 'MAD Engineering Governance', reviewCycle: 'Quarterly', sections: ['Responsive Design', 'Accessibility', 'Merge Gate'], dependsOn: ['PRODUCT.md'] },
      'GOVERNANCE.md': { ownerRole: 'Repository Governance Owner', reviewCycle: 'Quarterly', sections: ['Branch & PR Governance', 'Repository Change & Deprecation Policy', 'Architecture decisions', 'Automated quality gates'], dependsOn: [] },
      'OPERATIONS.md': { ownerRole: 'Platform/Deployment Owner', reviewCycle: 'Bi-annual', sections: ['Environment Matrix', 'Database Backup & Restore', 'Incident Response', 'Verification Requirements'], dependsOn: ['ARCHITECTURE.md', 'GOVERNANCE.md'] },
      'CHANGELOG.md': { ownerRole: 'Repository Governance Owner', reviewCycle: 'Ongoing', sections: ['Version History'], dependsOn: ['GOVERNANCE.md'] },
    },

    approvedGeneratedDirs: ["reports/", ".governance/"],
    disallowedTempPatterns: ["temp", "tmp", "draft", "backup"],
    exemptEntrypoints: [
      "README.md",
      "GOVERNANCE.md",
    ],
    duplicateThreshold: {
      error: 95,
      warn: 85,
    },
    duplicateExclusions: ["docs/governance/rules"],
    // Configuration location for rule enforcement levels.
    // Promotion from WARN to FAIL_BUILD will happen after successful validation.
    enforcement: {
      "VAL-DOC-001": "FAIL_BUILD", // Local workstation paths
      "VAL-DOC-002": "FAIL_BUILD", // Absolute filesystem paths
      "VAL-DOC-003": "FAIL_BUILD", // Broken link targets
      "VAL-DOC-004": "FAIL_BUILD", // Case-sensitive filename casing
      "VAL-DOC-005": "WARN", // Secret & credential detection (staged rollout)
      "VAL-DOC-006": "WARN", // Duplicate document detection (staged rollout)
      "VAL-DOC-007": "WARN", // Reachability-based orphan detection (staged rollout)
      "VAL-DOC-008": "FAIL_BUILD", // Lifecycle classification
    },
  },
  codeQuality: {
    thresholds: {
      overallMaxLines: 250,
      pageMaxLines: 100,
      componentMaxLines: 150,
      hookMaxLines: 150,
      controllerMaxLines: 200,
      serviceMaxLines: 249,
      schemaMaxLines: 249,
      testMaxLines: 249,
      maxComplexity: 15,
      maxStateHooks: 10,
    },
    enforcement: {
      "VAL-QUAL-001": "FAIL_BUILD",
      "VAL-QUAL-002": "FAIL_BUILD",
      "VAL-QUAL-003": "FAIL_BUILD",
      "VAL-QUAL-004": "FAIL_BUILD",
      "VAL-QUAL-005": "FAIL_BUILD",
      "VAL-QUAL-006": "FAIL_BUILD",
      "VAL-QUAL-007": "WARN",
      "VAL-QUAL-008": "WARN",
    },
    /**
     * BASELINE CODE QUALITY EXCEPTIONS
     * Every existing legacy file exceeding thresholds is documented below.
     * Rules:
     * 1. The maxLinesCeiling is FROZEN at its exact line count. Files CANNOT grow further.
     * 2. Exceptions have an expiration date for time-bound cleanup.
     * 3. Any new file exceeding thresholds immediately triggers a build failure.
     */
    exceptions: [
      // Custom Hooks (all compliant!)
      // UI Components
      // Controllers
      // Services (all compliant!)
      // Schemas & Types (all compliant!)
      // Test Suites
    ],
  },
};
