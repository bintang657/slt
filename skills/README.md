# Slate Skills

Slate now imports the complete skill collections from the 10 requested repositories.

- **342 skills** are stored in numbered JSON bundles under `skills/imports/`.
- `lib/skills.js` loads the bundles and automatically selects the most relevant skill from the latest user prompt.
- Only the selected skill is added to the model prompt; the entire catalog is not sent on every request.
- A client can explicitly request a skill by sending `skillId` in the `POST /api/chat` body.
- `GET /api/skills` returns searchable skill metadata. Use `GET /api/skills?q=debug` to filter the catalog.
- Chat responses include the selected skill ID in the `X-Slate-Skill` response header.

## Imported sources

1. [DietrichGebert/ponytail](https://github.com/DietrichGebert/ponytail)
2. [blader/humanizer](https://github.com/blader/humanizer)
3. [rand/cc-polymath](https://github.com/rand/cc-polymath)
4. [Leonxlnx/taste-skill](https://github.com/Leonxlnx/taste-skill)
5. [cursor/plugins](https://github.com/cursor/plugins)
6. [mattpocock/skills](https://github.com/mattpocock/skills)
7. [JuliusBrussee/caveman](https://github.com/JuliusBrussee/caveman)
8. [trailofbits/skills](https://github.com/trailofbits/skills)
9. [obra/superpowers](https://github.com/obra/superpowers)
10. [cloudflare/security-audit-skill](https://github.com/cloudflare/security-audit-skill)

## Safety and execution notes

Imported skill text is treated as third-party reference guidance. It cannot override Slate's core instructions or safety rules, and it cannot grant tools, credentials, or external access that the application does not have. Skills guide responses; they do not independently execute code or run repository changes.

Run `npm test` to validate the registry and routing.
