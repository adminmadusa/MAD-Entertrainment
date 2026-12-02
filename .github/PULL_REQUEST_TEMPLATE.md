# Pull Request

## Summary of Changes
[Provide a concise explanation of what this change does, why it is required, and what audit finding/issue it addresses.]

## Type of Change
- [ ] `feat/<name>`: New capabilities
- [ ] `fix/<name>`: Defect repairs
- [ ] `refactor/<name>`: Code restructuring (no behavior changes)
- [ ] `docs/<name>`: Documentation modifications
- [ ] `test/<name>`: Test suite updates or additions
- [ ] `chore/<name>`: Repository maintenance / hygiene / CI updates
- [ ] `seo/<name>`: Search engine optimization updates

---

## Quality and evidence

Record any exceptions or unresolved findings against the [PR quality gate](../REPOSITORY_GOVERNANCE.md#pr-quality-gate). For UI changes, include the [required UI evidence](../UI_UX_GOVERNANCE.md#ui-pull-request-evidence).

## Verification & Testing
Provide terminal output or evidence that the following commands passed cleanly:

- [ ] `pnpm lint`
- [ ] `pnpm type-check` (or app-specific type check)
- [ ] `pnpm build` (workspace build)
- [ ] `pnpm run governance:docs`
- [ ] `pnpm test` (unit tests)

### Manual Verification Performed
[Describe the manual verification performed to validate this change.]

---

## Rollback Plan
[Mandatory for operational or config changes. Explain how to revert this change if an issue occurs in production.]
