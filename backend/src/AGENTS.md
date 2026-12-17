# Source guidance

- Keep HTTP handling in controllers and business logic in injectable providers; register them through the appropriate NestJS module.
- Follow the existing ESM import convention, including `.js` suffixes on relative TypeScript imports.
- Keep changes focused, preserve type safety, and test observable behavior rather than implementation details.
- For NestJS work, use the relevant skill in `../../.github/skills/` (for example, `nestjs-feature` for endpoints or `nestjs-testing` for tests); avoid loading unrelated skills.
