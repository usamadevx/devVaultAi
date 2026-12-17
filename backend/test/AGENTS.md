# End-to-end test guidance

- Test behavior through the NestJS application and HTTP boundary; keep setup and teardown explicit.
- Follow existing Vitest and Supertest patterns, and close application instances after each test.
- Keep each test focused on the behavior introduced or changed.
