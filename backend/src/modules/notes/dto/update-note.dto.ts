import { z } from 'zod';

const updateNoteSchema = z.object({
  title: z.string().trim().min(1).optional(),
  content: z.string().trim().min(1).optional(),
  tags: z.array(z.string().trim()).optional(),
});

export class UpdateNoteDto {
  static schema = updateNoteSchema;

  title?: string;
  content?: string;
  tags?: string[];
}
