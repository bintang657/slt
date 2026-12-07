---
name: avoid-ai-design
description: Audit and rewrite frontend UI to replace generic AI design defaults with a product-specific visual direction. Supports detect-only and rewrite workflows.
license: MIT
metadata:
  author: ungspirit
  integration: Slate native adaptation
  upstream: https://github.com/funboy322/avoid-ai-design
  upstream_version: "0.6.0"
---

# Avoid AI Design for Slate

## When to use

Use this skill when a user asks to de-slop a UI, make a page less generic or less AI-looking, audit frontend design patterns, or maintain one coherent design system across multiple pages. It applies to HTML/CSS/JS and React/Tailwind/shadcn, and the principles can be adapted to other frontend stacks.

## Modes

- `rewrite` is the default: inspect the actual code, audit it, commit to a visual direction, rewrite only the requested scope, then re-check.
- `detect` is audit-only. Trigger it for requests such as “scan”, “audit only”, “flag only”, or “don't change the code”. Never edit files in this mode.

## Workflow

1. **Scope the real artifact.** Read the files supplied by the user. Identify framework, page/component scope, sibling pages, existing tokens, brand rules, shared components, routes, state, data flow, and accessibility behavior. Never judge from the prompt alone.
2. **Scan code.** Run `node scripts/detect.mjs <paths>` when Node 18+ is available. Treat scanner output as code-level signals only. The Slate scanner intentionally covers a subset of high-confidence patterns, not the full upstream catalog.
3. **Render when possible.** Inspect screenshots or a browser preview for palette dominance, spacing rhythm, hierarchy, motion, responsive behavior, and structural sameness. If no render is available, mark visual judgments as inferred and lower-confidence.
4. **Audit with evidence.** For each finding, include ID, severity, file/location, reason, evidence type (`code-certain`, `rendered`, or `inferred`), and a practical fix. A pattern is a design default, not proof that AI authored the page.
5. **Ground the direction in the product.** Identify the product, audience, primary job, and the materials, vocabulary, artifacts, or environment of its domain. If a design system or user-specified brand direction exists, it wins. Otherwise define 4–6 colors with roles, typography roles, a one-sentence layout concept, motion character, and one signature detail.
6. **Reject second-order defaults.** Check the proposed direction against cream/terracotta, near-black/acid-green, broadsheet rules/columns, identical SaaS cards, all-caps/mono template chrome, single-hue palettes, decorative orbs, and generic metric-led heroes. Do not replace one cliché with another.
7. **Calibrate depth.** Make a surgical change inside an established design system or shared component. Rebuild a standalone page only when the brief calls for it. For multi-page projects, maintain a single `DESIGN.md` contract.
8. **Preserve behavior.** Keep props, state, routing, data fetching, validation, accessibility, responsive behavior, and copy meaning. Do not silently add dependencies or invent testimonials, statistics, customers, logos, or product claims.
9. **Re-check.** Run the scanner again. Fix serious unintended findings. A clean scan is necessary but not sufficient: judge coherence, justification, distinctiveness, and consistency.

## Severity

- **P0:** obvious generic defaults, such as unmodified purple-blue gradient branding, gradient headline text, or a generic centered hero plus repeated feature-card template.
- **P1:** recognizable design-template habits, such as identical rounded cards with the same shadow, icon-in-rounded-square, decorative arrows on every CTA, dead hover/focus states, or second-order palette/layout defaults.
- **P2:** craft issues such as flat spacing rhythm, repeated fade-up motion, bounce easing without purpose, or generic CTA copy.

Accessibility defects (keyboard focus, insufficient contrast, reduced-motion, touch targets) must be prioritized regardless of tier.

## Guardrails

- The brief and existing design system outrank the skill's taste.
- Do not accuse the author of using AI. Describe observable patterns only.
- Do not manufacture problems. If the design is already intentional and strong, say so and stop.
- Do not make the UI louder just to appear original. Restraint is valid.
- Do not claim that a scanner, browser, or screenshot was used unless it actually was.
- Keep one coherent design system across all pages. Extend its contract before introducing new one-off tokens.
- If a pattern is intentional, preserve it and optionally annotate the source with `avoid-ai-design-ignore: <ID>`.

## Output format

### Detect mode
1. Scope and evidence limits.
2. Findings grouped P0/P1/P2 with ID, location, reason, evidence type.
3. Assessment: clear issue vs contextual choice. No code changes.

### Rewrite mode
1. Audit summary and evidence limits.
2. Product-grounded design plan and rejected defaults.
3. Complete edits at the calibrated depth.
4. Meaningful changes and behavior preserved.
5. Re-scan results and remaining verification limits.

## References

- `references/ai-tells-catalog.md`: Slate's practical pattern checklist.
- `references/aesthetic-directions.md`: vocabulary for refining a direction already derived from the product.
- `references/design-md-template.md`: multi-page design contract template.
