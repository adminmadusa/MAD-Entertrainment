# VAL-UI-021

Image Missing Dimensions (CLS Risk)

---

## Purpose

Detects <img> elements missing explicit width and height attributes, which causes Cumulative Layout Shift (CLS).

---

## Why This Rule Exists

Browsers cannot reserve space for images without explicit dimensions, causing layout to shift as images load. CLS degrades Core Web Vitals scores and user experience.

---

## Detection Logic

Scans TSX/JSX files for <img elements that are missing width= or height= attributes.

---

## Governance Source

| Field | Value |
|-------|-------|
| Standard | UI-001 |
| Document | UI_UX_GOVERNANCE.md |
| Section | 18. Performance |

---

## Examples

### ✅ Compliant

```tsx
<img src="/ticket.png" alt="Event ticket" width={640} height={360} />
```

### ❌ Non-Compliant

```tsx
<img src="/ticket.png" alt="Event ticket" />
// Missing width and height — causes CLS.
```

---

## Acceptance Criteria

**PASS**: Every <img> element has explicit width and height attributes.

**FAIL**: Any <img> element is missing width or height.

---

## Common False Positives

Next.js Image component (<Image />) handles dimensions differently — this rule should be scoped to native <img> elements only.

---

## Remediation

Add width and height attributes matching the intrinsic image dimensions. Use aspect-ratio CSS to maintain proportions responsively.

---

## Related Rules

Refer to the main [rule catalog](../RULES.md) for related rules in the UI category.
