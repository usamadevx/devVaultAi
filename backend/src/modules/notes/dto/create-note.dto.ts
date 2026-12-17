import { z } from 'zod';

const createNoteSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, { message: 'Title must be at least 3 characters' }),
  content: z
    .string()
    .trim()
    .min(3, { message: 'Content must be at least 3 characters' }),
  tags: z.array(z.string().trim()).optional().default([]),
});

export class CreateNoteDto {
  static schema = createNoteSchema;

  title!: string;
  content!: string;
  tags!: string[];
}
