# AGENTS.md

## Backend working rules

- Implement one requested feature or fix at a time. First inspect the relevant code and tests; clarify only when an important behavior or scope is ambiguous.
- For framework features, prefer built-in framework or runtime capabilities first, then official framework packages, then trusted ecosystem libraries; write custom code only when those options do not fit. Check current official documentation and compatibility before adding a dependency.
- Prefer the smallest clear solution that fits existing NestJS patterns. Avoid unnecessary abstractions, dependencies, and unrelated changes.
- Keep code readable, typed, and explicit about errors. Validate untrusted input at application boundaries; never log secrets.
- Add focused tests for changed behavior and run the relevant tests, lint, or build before finishing. Report any validation that could not be run.
- Follow the more specific `AGENTS.md` in a subdirectory when working there; these files add local guidance without repeating these rules.
