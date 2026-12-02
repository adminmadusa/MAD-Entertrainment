---
name: code-clean
description: Audit repository code for duplication, dead code, architectural boundaries, naming conventions, and file complexity.
---

# Code Clean Skill

Trace actual consumers before proposing rewrites or removal. Check exports, aliases, framework file conventions, dynamically loaded modules, CI, migrations, and external callers. Treat static analysis as a candidate list. Compare behavior and ownership before consolidating, including default values, error handling, and legacy data. Report evidence and remaining uncertainty. Apply file and complexity limits from the [governance config](../../../scripts/governance/core/governance.config.ts).
