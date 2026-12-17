import { z } from 'zod';

const generateTagsSchema = z.object({
  content: z
    .string()
    .trim()
    .min(10, { message: 'Content must be at least 10 characters long' }),
});

export class GenerateTagsDto {
  static schema = generateTagsSchema;

  content!: string;
}

export const AutoTagSchema = z.object({
  tags: z
    .array(z.string())
    .min(1)
    .max(4)
    .describe('Short lowercase technical tags like docker, nestjs, prisma'),
});

export type AutoTagOutput = z.infer<typeof AutoTagSchema>;
