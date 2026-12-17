import { z } from 'zod';

const askNoteSchema = z.object({
  q: z
    .string()
    .trim()
    .min(2, { message: 'Search query must be at least 2 characters' }),
});

export class AskNoteDto {
  static schema = askNoteSchema;

  q!: string;
}
