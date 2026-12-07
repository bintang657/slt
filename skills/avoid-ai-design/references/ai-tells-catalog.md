# AI Design Tells Catalog (Slate checklist)

A tell is a signal that a default may have been left unchosen. It is not proof of AI authorship. Confirm code-level signals in source and visual signals in a rendered page.

Severity: P0 = obvious generic default; P1 = designer/developer-recognizable template habit; P2 = craft/polish issue. Accessibility defects are high priority regardless of tier.

## Color and surfaces

| ID | Tier | Signal | Better decision |
|---|---|---|---|
| C1 | P0 | Purple-to-blue gradient used as the main identity without a product reason | Choose a palette from the product's domain and assign each color a role |
| C2 | P1 | Every section/card uses the same rounded surface and shadow | Establish surface hierarchy; use flat regions where elevation adds no meaning |
| C3 | P1 | Decorative glow orbs, bokeh, or blur blobs behind content | Use only when they communicate a real product state or brand motif |
| C4 | P2 | Many accent colors with no semantic roles | Map colors to action, status, emphasis, and neutral surfaces |
| C5 | P1 | One-note palette where all colors are variations of one hue | Build contrast with distinct but coherent roles |
| C6 | P1 | Cream/terracotta or near-black/acid-green applied reflexively | Keep only when the brief or product world justifies it |
| C7 | P1 | Dark slate/navy, espresso/orange, or beige/sand chosen as another safe template | Derive colors from the actual subject; don't merely switch trend palettes |

## Typography

| ID | Tier | Signal | Better decision |
|---|---|---|---|
| T1 | P0 | Inter used for every role without typographic intent | Choose faces and roles deliberately; Inter is acceptable when justified |
| T2 | P1 | Gradient or accent color applied to one random headline word | Make hierarchy through scale, weight, and composition first |
| T3 | P1 | ALL-CAPS eyebrow labels and tracking repeated above every heading | Use labels only when they carry information |
| T4 | P1 | Monospace used as costume for every small label | Reserve mono for actual technical data or code |
| T5 | P2 | Weak type scale, inconsistent line-height, or body measure too wide | Define a clear scale and readable measure |

## Layout and structure

| ID | Tier | Signal | Better decision |
|---|---|---|---|
| L1 | P0 | Centered generic hero followed by three identical feature cards | Lead with the product's most characteristic proof or workflow |
| L2 | P1 | Every content block is wrapped in a card | Use sections, tables, lists, and open layouts where appropriate |
| L3 | P1 | Default four-column footer regardless of content | Make footer reflect real navigation and support needs |
| L4 | P1 | Large metric + tiny label used as a generic hero | Lead with the question the page must answer |
| L5 | P1 | Identical card grid repeated across unrelated sections | Vary structure according to information hierarchy |
| L6 | P2 | Flat spacing with no grouping rhythm | Use spacing to express relationships |
| L7 | P1 | Broadsheet rules and dense columns used on non-editorial products | Use editorial structure only when the content earns it |

## Components and interaction

| ID | Tier | Signal | Better decision |
|---|---|---|---|
| K1 | P1 | Icon inside a rounded square on every feature | Use icons only where they improve recognition or scanning |
| K2 | P1 | Same large radius and shadow on every surface | Define radius/elevation by component role |
| K3 | P1 | Decorative arrow attached to every CTA | Use arrows only when they clarify navigation or movement |
| K4 | P1 | Thick colored border on the left of every card | Use borders as separators or state indicators, not decoration |
| K5 | P1 | Unmodified component-library theme | Customize tokens and states to the product while preserving accessibility |
| K6 | P2 | Hover effect without keyboard focus or meaningful state | Implement hover, focus-visible, active, disabled, and loading coherently |
| K7 | P2 | Modal used for a task that does not need interruption | Prefer inline disclosure or a dedicated page when appropriate |

## Copy and motion

| ID | Tier | Signal | Better decision |
|---|---|---|---|
| CP1 | P1 | Generic phrases such as “Elevate your workflow” | State the concrete task or outcome without unsupported claims |
| CP2 | P2 | CTA labels like “Learn more” where a precise action is possible | Use action-specific language |
| M1 | P2 | Same fade-up animation on every section/card | Choreograph one or two purposeful motion moments |
| M2 | P1 | Hover motion applied to every card without interaction value | Animate only interactive or state-changing elements |
| M3 | P2 | Bounce easing used as a default | Match easing to the product's motion character |
| M4 | P1 | Motion ignores `prefers-reduced-motion` | Provide reduced-motion behavior |
| M5 | P1 | Dead focus/hover states or invisible keyboard focus | Make all interactive states visible and usable |

## Product UI

| ID | Tier | Signal | Better decision |
|---|---|---|---|
| A1 | P1 | Three onboarding slides with dots by default | Teach only what the user needs at the moment of use |
| A2 | P1 | Every metric becomes a separate dashboard card | Organize around the user's primary question and workflow |
| A3 | P1 | Generic empty state with “Create your first project” | Explain why the state is empty and offer the next relevant action |
| A4 | P1 | Generic “Something went wrong” error | Explain what failed, what remains safe, and how to recover |
| A5 | P2 | Unrequested daily tips or AI insights added to dashboards | Include only modules that support a real user job |

## Consistency and design-system drift

| ID | Tier | Signal | Better decision |
|---|---|---|---|
| X1 | P1 | Page two invents a different palette, nav, footer, or type scale | Keep a shared `DESIGN.md` contract and reusable components |
| X2 | P2 | One-off tokens appear without updating the design system | Add a token to the contract before using it |
| X3 | P1 | User's explicit brand choices are overridden by a trendy redesign | Treat the brief and brand rules as constraints |

## Review checklist

- Is each color tied to a role?
- Does typography have a clear hierarchy and purpose?
- Does the layout reflect the product's actual content and task?
- Are cards, shadows, and radii used selectively?
- Are hover, focus, loading, disabled, error, and empty states designed?
- Does motion respect reduced-motion preferences?
- Are contrast and keyboard navigation acceptable?
- Do sibling pages share the same tokens and navigation?
- Could this page be swapped with a competitor's page without anyone noticing? If yes, find the product-specific detail.
