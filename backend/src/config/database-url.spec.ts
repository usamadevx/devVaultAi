import { getDatabaseUrl } from './database-url.js';

describe('getDatabaseUrl', () => {
  const originalDatabaseUrl = process.env.DATABASE_URL;

  afterEach(() => {
    if (originalDatabaseUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = originalDatabaseUrl;
    }
  });

  it('returns a PostgreSQL connection URL', () => {
    process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/app';

    expect(getDatabaseUrl()).toBe(process.env.DATABASE_URL);
  });

  it('rejects missing or non-PostgreSQL URLs', () => {
    delete process.env.DATABASE_URL;
    expect(() => getDatabaseUrl()).toThrow(
      'DATABASE_URL must be a valid PostgreSQL connection URL',
    );

    process.env.DATABASE_URL = 'mysql://localhost/app';
    expect(() => getDatabaseUrl()).toThrow(
      'DATABASE_URL must be a valid PostgreSQL connection URL',
    );
  });
});
