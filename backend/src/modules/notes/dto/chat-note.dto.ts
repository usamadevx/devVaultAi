import { z } from 'zod';

const chatNoteSchema = z.object({
  message: z.string().trim().min(1, { message: 'Message must not be empty' }),
});

export class ChatNoteDto {
  static schema = chatNoteSchema;

  message!: string;
}
