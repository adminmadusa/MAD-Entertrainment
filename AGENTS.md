# Repository agent instructions

- **Owner**: Repository Governance Owner
- **Status**: Mandatory
- **Version**: 2.1
- **Review Cycle**: Quarterly
- **Last Updated**: 2026-12-02
- Related Documents:
  - [Repository governance](GOVERNANCE.md)
  - [Architecture and coding standards](ARCHITECTURE.md)
  - [API contracts](ARCHITECTURE.md#api-contracts)
  - [UI/UX governance](DESIGN.md)
  - [Verification](OPERATIONS.md#verification-requirements)

## Responsibilities

Apply [repository policy](GOVERNANCE.md) and the standards for the affected area. Read the relevant architecture sections and trace the actual callers before proposing changes. Select skills under `.agents/skills/` for the task and explain their role.

Run a read-only audit first. Audit-only work prohibits modifying files, installing packages, staging, committing, pushing, merging, rebasing, and deleting branches unless the user explicitly authorizes the action. Treat secrets as runtime configuration and keep their values out of source, logs, and reports.

## Workflow

1. Classify the task, scope, and risk. Confirm the tracking issue, current branch, and working tree.
2. Search for existing implementations, contracts, and standards. Trace direct and indirect consumers, including framework entry points, external clients, workers, and migrations. For an API change, identify the method, route, request, response, errors, authorization, and owning service.
3. Record one readiness outcome. **A — Already implemented:** verify and close or document. **B — Partially implemented:** extend the existing implementation. **C — Not implemented:** implement on a dedicated branch. **D — Rejected:** close with the reason.
4. Present the branch and Git status, files to change, purpose, risk, patch summary, verification plan, and rollback plan. **Wait for explicit user approval before editing.**
5. Implement incrementally. Reuse existing code and update owning documentation when responsibilities, dependencies, contracts, or execution flows change. Verify compatibility before retiring an interface.
6. Run the applicable [verification commands](OPERATIONS.md#verification-requirements), review the diff, and clear the [PR quality gate](GOVERNANCE.md#pr-quality-gate) and applicable [UI merge gate](DESIGN.md#26-merge-gate).

Keep one implementation task active. Completion requires verified implementation, passing checks, approval and merge, local and remote branch cleanup, and synchronized `develop`. Follow [branch and PR governance](GOVERNANCE.md#8-branch--pr-governance). Track unrelated findings in the issue backlog.

## Investigation (GOV-INV-001)

For defects, follow the [development skill](.agents/skills/development/SKILL.md). Record observations, test independent hypotheses, check relevant upstream behavior, and isolate a reproduction when possible. Attempt to falsify the proposed cause before editing. Label material findings as verified facts, experimental results, inferences, hypotheses, or unknowns and state confidence. Proceed when the cause is supported and the remaining uncertainty will leave the decision unchanged.

## Enforced checks

The [governance configuration](scripts/governance/core/governance.config.ts) defines limits, enforcement, and time-bound exceptions. The [rule catalog](GOVERNANCE.md#rule-reference) identifies the owning executable registry. Keep active policies in their owning documents and verify references whenever content moves.
