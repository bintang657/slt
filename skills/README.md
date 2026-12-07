# Slate Skill Catalog

Slate uses progressive disclosure: the server selects one focused skill per request, then combines it with the shared system prompt. Existing skill definitions remain in `lib/skills.js`; five specialist design skills remain in `lib/design-skills.js`.

Current inventory:
- 28 original general skills.
- 5 added specialist skills: Riset, Analisis Data, Keamanan Defensif, Video & Motion, Strategi Produk.
- 5 design skills: Frontend Design, Impeccable, Taste, UI UX Pro Max, Hue.
- 1 anti-generic-design skill: Avoid AI Design.

Total: 39 skill profiles. Eleven original modes plus the five new specialist modes are manually selectable in the mode menu; the other original skills are automatically selected from the user's request. Avoid AI Design is also auto-selected when its intent is detected.

The skill selector is not a tool executor. It guides model behavior. Actual capabilities remain limited to the APIs and tools implemented by Slate (chat/search, file text context, and the image-generation endpoints).
