import { z } from 'zod';

const databaseUrlSchema = z
  .string()
  .url()
  .refine((value) => ['postgres:', 'postgresql:'].includes(new URL(value).protocol));

export function getDatabaseUrl(): string {
  const result = databaseUrlSchema.safeParse(process.env.DATABASE_URL);
  if (!result.success) {
    throw new Error('DATABASE_URL must be a valid PostgreSQL connection URL');
  }

  return result.data;
}
