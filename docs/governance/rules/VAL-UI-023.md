# VAL-UI-023

Overflow-X Hidden on Root Container

---

## Purpose

Detects overflow-x: hidden on root-level containers, which masks horizontal scroll defects.

---

## Why This Rule Exists

Applying overflow-x: hidden to root containers hides the symptom of horizontal overflow rather than fixing the cause. It also breaks sticky positioning and scroll-linked animations.

---

## Detection Logic

Scans CSS, Tailwind, and styled-components for overflow-x: hidden applied to html, body, or elements with class names suggesting a root page wrapper.

---

## Governance Source

| Field | Value |
|-------|-------|
| Standard | UI-001 |
| Document | UI_UX_GOVERNANCE.md |
| Section | 2. Responsive Design |

---

## Examples

### ✅ Compliant

```css
.card-container { max-width: 100%; }
```

### ❌ Non-Compliant

```css
body { overflow-x: hidden; }
// Masks overflow instead of fixing it.
```

---

## Acceptance Criteria

**PASS**: No root-level containers apply overflow-x: hidden.

**FAIL**: overflow-x: hidden is applied to html, body, or a root page wrapper.

---

## Common False Positives

overflow-x: hidden on a scroll-container component (not a root page wrapper) is legitimate. Scope to root-level selectors only.

---

## Remediation

Remove overflow-x: hidden from root containers. Identify and fix the element causing horizontal overflow — usually a component with a fixed width wider than the viewport or missing max-width: 100%.

---

## Related Rules

Refer to the main [rule catalog](../RULES.md) for related rules in the UI category.
