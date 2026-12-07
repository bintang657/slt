# DESIGN.md template

Use for multi-page projects. Existing user-authored design systems always win; do not replace one without permission. Fill every token from the actual brief, never copy example values blindly.

```md
---
version: 1
name: <product>
description: <product, audience, and intended experience>
colors:
  ground: "<hex>"
  ink: "<hex>"
  muted: "<hex>"
  signal: "<hex>"
typography:
  display: <font and role>
  body: <font and role>
  mono: <font and role, if needed>
rounded:
  sm: <radius>
  md: <radius>
spacing:
  sm: <step>
  md: <step>
  lg: <step>
---

## Overview
<Product, audience, primary job, and source of the visual direction.>

## Colors
<Roles, rationale, and contrast notes.>

## Typography
<Faces, scale, weights, line heights, and roles.>

## Layout
<Grid, alignment, container widths, and responsive behavior.>

## Elevation & Depth
<When surfaces lift and when they remain flat.>

## Shapes
<Radius by component role.>

## Components
<Shared navigation, footer, buttons, cards, fields, and states.>

## Do's and Don'ts
- Reuse shared tokens and components on every page.
- Add tokens here before using them in a page.
- Don't change: <user/brand choices>
- Don't use: <defaults deliberately refused>
```
