import { Injectable } from '@nestjs/common';
import { AgentFunction } from '@nestjs/ai';
import { z } from 'zod';
import { NotesService } from './notes.service.js';

@Injectable()
export class NotesTools {
  constructor(private readonly notesService: NotesService) {}

  @AgentFunction({
    name: 'search-notes',
    description:
      'Search existing developer notes in the vault by title or content keyword.',
    inputSchema: z.object({
      keyword: z
        .string()
        .min(1)
        .describe('Keyword to search in note titles or content, e.g. docker, pgvector'),
    }),
  })
  async searchNotes({ keyword }: { keyword: string }) {
    const allNotes = await this.notesService.getAllNotes();
    const term = keyword.toLowerCase();

    const matches = allNotes
      .filter(
        (n) =>
          n.title.toLowerCase().includes(term) ||
          n.content.toLowerCase().includes(term),
      )
      .slice(0, 5)
      .map((n) => ({
        id: n.id,
        title: n.title,
        content: n.content,
        tags: n.tags,
      }));

    return { count: matches.length, notes: matches };
  }

  @AgentFunction({
    name: 'create-note',
    description: 'Create and save a new developer note with embeddings in the vault.',
    inputSchema: z.object({
      title: z.string().min(1).describe('Short clear title for the note'),
      content: z.string().min(1).describe('Main technical content of the note'),
      tags: z
        .array(z.string())
        .optional()
        .describe('Optional lowercase tags like nestjs, docker'),
    }),
  })
  async createNote(input: { title: string; content: string; tags?: string[] }) {
    return this.notesService.createNote({
      title: input.title,
      content: input.content,
      tags: input.tags ?? [],
    });
  }
}