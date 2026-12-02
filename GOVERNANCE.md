# Repository governance

- **Owner**: Repository Governance Owner
- **Status**: Active
- **Version**: 1.0
- **Review Cycle**: Quarterly
- **Last Updated**: 2026-12-02

Related Documents:
- [AGENTS.md](AGENTS.md)
- [ARCHITECTURE.md](ARCHITECTURE.md)
- [DESIGN.md](DESIGN.md)
- [OPERATIONS.md](OPERATIONS.md)

## Responsibilities

The repository maintainer owns repository policy. Architecture, API, deployment, security, and UI changes require approval from the relevant owner. Review [CODEOWNERS](.github/CODEOWNERS) and preserve the [agent approval workflow](AGENTS.md). Each shared contract or business rule has one owner.

## 8. Branch & PR Governance

### Branch Management
- **Allowed Branches**:
  - `feat/<name>`: New capabilities.
  - `fix/<name>`: Defect repairs.
  - `refactor/<name>`: Code restructuring.
  - `audit/<name>`: Discovery and diagnostics. **No code modifications allowed on audit branches.**
  - `docs/<name>`: Documentation modifications.
  - `test/<name>`: Test modifications.
  - `chore/<name>`: Maintenance tasks.
- **Lifecycle Boundaries**:
  - Strict mapping: **1 Issue = 1 Branch = 1 PR**. Reusing merged branches or combining issues is prohibited.
  - Stale branches (behind `develop` by more than 30 commits) must be rebased or deleted.
  - Immediately delete branches upon merge in accordance with **RULE-GIT-001** and **RULE-GIT-002**.

### Git Branch Cleanup Standard (RULE-GIT-001)

#### Preconditions
Before deleting a feature branch:
- The associated Pull Request is merged.
- The working tree is clean (no uncommitted or unstaged changes).
- All CI/CD checks have passed.

#### Cleanup Protocol Steps
1. **Verify Working Tree**:
   Run `git status` and confirm there is `nothing to commit, working tree clean`.
2. **Synchronize Target**:
   Switch to `develop` and pull the latest changes:
   ```bash
   git checkout develop
   git pull origin develop
   ```
3. **Verify PR Merge Status**:
   Confirm the Pull Request has been merged on GitHub.
4. **Verify Integration (Merge-Strategy-Agnostic)**:
   Apply both checks — they handle all three merge strategies (merge commit, squash, rebase):

   **Step 4a — Ancestor Reachability** (works for standard merge commits):
   ```bash
   git merge-base --is-ancestor feature-branch develop
   ```
   - Exit code `0` (true): The branch tip is a direct ancestor of `develop`. Proceed to step 5.
   - Exit code `1` (false): The commit is not reachable by ancestry. This is expected for squash or rebase merges. Continue to Step 4b.

   **Step 4b — Tree Equivalence** (works for squash and rebase merges):
   ```bash
   git diff develop feature-branch
   ```
   - Empty output: The working trees are identical. All code is integrated. Proceed to step 5.
   - Non-empty output: STOP. The branch contains unique changes not yet in `develop`.

   **Step 4c — Patch Equivalence (Optional Confirmation)**:
   ```bash
   git cherry develop feature-branch
   ```
   - All lines prefixed with `-`: Patch-equivalent commits exist on `develop`. Safe to delete.
   - Any line prefixed with `+`: STOP. The branch contains at least one unique patch not yet integrated.

5. **Delete Local Branch**:
   Run safe delete:
   ```bash
   git branch -d feature-branch
   ```
   Only if the PR is merged and either ancestry or verified tree equivalence confirms integration, you may force-delete:
   ```bash
   git branch -D feature-branch
   ```
6. **Delete Remote Branch** (if not already deleted on GitHub):
   ```bash
   git push origin --delete feature-branch
   ```
7. **Prune References**:
   ```bash
   git fetch --prune
   ```
8. **Final Verification**:
   Confirm all three checks pass:
   ```bash
   git status      # must show: nothing to commit, working tree clean
   git branch      # feature branch must NOT appear
   git branch -r   # remote tracking ref must NOT appear
   ```

### Working Tree State Rule (RULE-GIT-002)
A feature branch **must not** be deleted while the local repository contains uncommitted or unstaged changes.

If the working tree is not clean, you must do one of the following before starting the cleanup protocol:
- **Commit** the changes.
- **Stash** the changes.
- **Discard** the changes.

### Pull Request & Review Requirements
No Pull Request may be merged without satisfying the following:
- **Required Reviewers**:
  - *Architecture Changes*: Approved by Architecture Owner.
  - *API Modifications*: Approved by Backend/API Owner.
  - *Deployment Changes*: Approved by Platform Owner.
  - *Security Changes*: Approved by Security Owner.
  - *Documentation Updates*: Approved by Repository Maintainer.
  - *UI Spacing/Layout*: Approved by Frontend Owner.
- **Evidence Requirements**: PRs must provide test logs, build results, or audit reports confirming compliance.
- **Rollback Requirements**: Every PR introducing operational changes must document a rollback strategy.
- **Changelog Requirement**: All merged PRs that modify features, APIs, architecture, or deployments must include a corresponding entry in [CHANGELOG.md](CHANGELOG.md).

---

### PR Quality Gate

Before merging any PR, confirm:
1. Is there a single source of truth?
2. Did we avoid adding duplicate logic?
3. Did we avoid adding duplicate validation?
4. Did we avoid adding duplicate UI?
5. Did we avoid creating dead code?
6. Did we avoid creating legacy code?
7. Did we avoid creating orphan UI?
8. Did we avoid creating orphan APIs?
9. Are frontend and backend aligned?
10. Are file size limits respected?
11. Can a new developer understand this in ten minutes?

### Release Governance

Before merging `develop` $\longrightarrow$ `live`:
* Build Passes (`pnpm run build`)
* Tests Pass (`pnpm run test`)
* Lint Passes (`pnpm run lint`)
* Governance Gating Passes (`pnpm run governance:docs`)
* Deployment Parity Verified (Render backend + Vercel frontend)
* Rollback Plan Documented

## 10. Repository Change & Deprecation Policy

### Change Triggers
`REPOSITORY_GOVERNANCE.md` must be updated if there are changes to:
- Code review rules or PR review matrices.
- Allowed branch names or branch promotion lifecycles.
- CI/CD workflow requirements or verification gates.
- Documentation structure or naming policies.
- Release version increments or deprecation schedules (must update [CHANGELOG.md](CHANGELOG.md)).

### Deprecation & Archiving Rules
- When a document is deprecated, a prominent `> [!WARNING] Deprecated` notice must be added at the top, referencing the replacing document.
- Historical ADRs are kept in the index for traceability; their status is updated to `Superseded` or `Deprecated`.

## Cleanup command

After review and merge, use `pnpm run governance:branch-cleanup <branch> --pr <number> --dry-run` to verify the reviewed head and merge evidence. Run without `--dry-run` only when authorized. The `governance:cleanup` script calls the same command. Preserve any ref whose tip changed after review.

## Automated quality gates

The [CI workflow](.github/workflows/ci.yml) owns required jobs and the PR warning and health gates. The [governance configuration](scripts/governance/core/governance.config.ts) owns line budgets, exceptions, and enforcement overrides. The [baseline](scripts/governance/core/code_quality_baseline.json) freezes existing debt. New files must meet the active limits and an over-limit file cannot grow. Remove baseline entries as files reach their limits.

Run the commands in [Operations](OPERATIONS.md#core-verification-commands). Note relevant issues, results, limitations, and rollback in the [PR template](.github/PULL_REQUEST_TEMPLATE.md).

## Coding standards

Use domain-oriented lowercase folder names, PascalCase component files, `use*` hooks, and descriptive, consistent suffixes for services, controllers, and schemas. Keep workspace dependencies explicit and acyclic. Applications integrate through workspace package entry points. Shared packages cannot import applications, and server code cannot import UI presentation. Keep shared types, utilities, and validators framework-independent. Shared validation must not depend on the UI package. Keep third-party versions synchronized where packages share a dependency, use root overrides for deliberate transitive resolutions, and declare the shared runtime host as a peer dependency where required. Follow [package boundaries](ARCHITECTURE.md#package-boundaries) and the shared UI rules in [Design](DESIGN.md). Search before introducing a helper, dependency, schema, or rule.

Keep source, tests, configuration, licensing, and required decisions in version control. Keep generated artifacts, local configuration, and credentials out of tracked source. Use a documented exception with an owner and expiration where the governance configuration supports one. Keep active documentation with its owner and use relative links.

## Documentation Standards

Maintain one living file per responsibility. Validate the path, casing, and anchors of internal links whenever files move. The required-document policy, including section and ownership checks, lives in the [governance configuration](scripts/governance/core/governance.config.ts). Generated reports are diagnostic artifacts to read on demand.

## 14. File Lifecycle

Apply the repository change and deprecation policy before retiring files or interfaces. Verify imports, runtime discovery, external clients, scripts, migrations, and CI consumers. Preserve release history, accepted decisions, and required notices.

## Architecture decisions

Use a numbered ADR for significant package, infrastructure, API, security, governance, authentication, payment, or booking decisions. Obtain the relevant owner’s approval. Maintain the existing [decision records](docs/decisions/). Run `pnpm run governance:docs --adr-index` for a current decision list. IDs remain permanent. Mark obsolete decisions superseded or deprecated with the replacement where applicable.

Use the following sections when drafting a decision: Metadata, Context, Problem Statement, Decision, Alternatives Considered, Consequences, Technical & Operational Impact, and References. Follow the [ADR validator](scripts/governance/validators/adr_validator.ts) for exact requirements. A proposed decision is under review, an accepted decision is approved, and an implemented decision is reflected in the shipped system.

## Rule reference

The [active registry](scripts/governance/rules/registry.ts) owns rule IDs, metadata and remediation. [Validator registration](scripts/governance/core/execution_engine.ts) controls scheduling. [The entry point](scripts/governance/index.ts) runs checks and reconciles findings. Run `pnpm run governance:docs` and use the `--validator`, `--rule` or `--category` filters for diagnostics. Use the full CI scan for merge evidence.

### Code quality

Use the executable configuration for file size, complexity, and state limits. Preserve stable rule IDs, existing blocking checks, and reproducible finding identities. Generate detailed Markdown reports on demand with `pnpm run governance:docs --markdown-reports`. Reports and historical records stay outside default agent context.
