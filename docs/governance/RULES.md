# Governance rule catalog

The [rule registry](../../scripts/governance/rules/registry.ts) loads rule IDs, categories, owners, severity, and remediation from [rule metadata](../../scripts/governance/rules/metadata/). The [governance configuration](../../scripts/governance/core/governance.config.ts) defines validator settings, thresholds, enforcement overrides, and exceptions.

## Code quality

Use the configuration for the active file size, complexity, and state limits. Check the registered exceptions before changing a file near its limit. Follow the [architecture coding standards](../../ARCHITECTURE.md#9-coding-standards) when splitting responsibilities.

## UI and UX

[UI-001](../../UI_UX_GOVERNANCE.md) owns UI policy. Implementation notes document examples, detection limits, and remediation.

- [VAL-UI-020](rules/VAL-UI-020.md)
- [VAL-UI-021](rules/VAL-UI-021.md)
- [VAL-UI-022](rules/VAL-UI-022.md)
- [VAL-UI-023](rules/VAL-UI-023.md)
- [VAL-UI-024](rules/VAL-UI-024.md)
- [VAL-UI-025](rules/VAL-UI-025.md)
- [VAL-UX-001](rules/VAL-UX-001.md)
- [VAL-UX-002](rules/VAL-UX-002.md)
- [VAL-UX-003](rules/VAL-UX-003.md)

## Running the checks

Use `pnpm run governance:docs` to run the validators. See the [engine guide](ENGINE.md) for filters and the [testing guide](../../TESTING.md) for repository verification.
