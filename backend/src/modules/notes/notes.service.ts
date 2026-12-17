import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';
import { CreateNoteDto } from './dto/create-note.dto.js';
import { AiService } from '@nestjs/ai';
import { UpdateNoteDto } from './dto/update-note.dto.js';
import { AutoTagSchema, GenerateTagsDto } from './dto/generate-tags.dto.js';
import { InjectQueue } from '@nestjs/bullmq';
import type { Queue } from 'bullmq';
import type { AiTextStream } from '@nestjs/ai';

type NoteEmbeddingJob = { noteId: string };

interface MatchedChunk {
  id: string;
  noteId: string;
  content: string;
  noteTitle: string;
  similarity: number;
}

@Injectable()
export class NotesService {
  constructor(
    private readonly prismaService: PrismaService,
    private readonly aiService: AiService,
    @InjectQueue('note-processing')
    private readonly noteQueue: Queue<NoteEmbeddingJob>,
  ) {}

  async createNote(createNoteDto: CreateNoteDto) {
    const { title, content, tags } = createNoteDto;
    const note = await this.prismaService.notes.create({
      data: {
        title,
        content,
        tags,
      },
    });

    await this.noteQueue.add('embed-note', {
      noteId: note.id,
    });

    return {
      message: 'Note saved. Embeddings are being generated in the background.',
      note,
      embeddingStatus: 'PROCESSING',
    };
  }

  async getQueueStatus() {
    const [counts, jobs] = await Promise.all([
      this.noteQueue.getJobCounts(
        'wait',
        'active',
        'completed',
        'failed',
        'delayed',
      ),
      this.noteQueue.getJobs(
        ['wait', 'active', 'completed', 'failed', 'delayed'],
        0,
        9,
        false,
      ),
    ]);

    const recentJobs = await Promise.all(
      jobs.map(async (job) => ({
        id: job.id ?? '',
        name: job.name,
        state: await job.getState(),
        timestamp: job.timestamp,
        attemptsMade: job.attemptsMade,
        attempts: job.opts.attempts ?? 1,
      })),
    );

    return {
      counts,
      recentJobs: recentJobs.sort((a, b) => b.timestamp - a.timestamp),
    };
  }

  async askNotes(question: string) {
    const { embedding } = await this.aiService.embed({
      label: 'ask-query',
      value: question,
    });
    const vectorString = `[${embedding.join(',')}]`;

    const matches = await this.prismaService.$queryRaw<MatchedChunk[]>`
      SELECT
        nc."id",
        nc."noteId",
        nc."content",
        n."title" AS "noteTitle",
        1 - (nc."embedding" <=> ${vectorString}::vector) AS "similarity"
      FROM "NoteChunk" nc
      JOIN "Notes" n ON n."id" = nc."noteId"
      ORDER BY nc."embedding" <=> ${vectorString}::vector ASC
      LIMIT 3
    `;

    if (!matches.length || matches[0].similarity < 0.35) {
      return {
        answer:
          'I could not find any relevant notes in your vault for this question.',
        sources: [],
      };
    }

    const context = matches
      .map((m, idx) => `[Source ${idx + 1} - ${m.noteTitle}]: ${m.content}`)
      .join('\n\n');

    const { text } = await this.aiService.generateText({
      label: 'rag-answer',
      instructions:
        'You are DevVault AI. Answer the question strictly and ONLY using facts written in the Context below. Do NOT invent code examples, library names, or details not explicitly present in the Context. Keep the answer short (2-3 sentences max).',
      prompt: `Context:\n${context}\n\nQuestion: ${question}`,
      maxOutputTokens: 200,
    });

    return {
      answer: text,
      sources: matches.map((m) => ({
        noteId: m.noteId,
        title: m.noteTitle,
        similarity: Number(m.similarity.toFixed(3)),
        snippet: m.content,
      })),
    };
  }

  async getAllNotes() {
    return this.prismaService.notes.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async getNoteById(id: string) {
    const note = await this.prismaService.notes.findUnique({
      where: { id },
    });
    if (!note) {
      throw new NotFoundException(`Note with id ${id} not found`);
    }
    return note;
  }

  async updateNote(id: string, dto: UpdateNoteDto) {
    const existing = await this.getNoteById(id);

    const updatedNote = await this.prismaService.notes.update({
      where: { id },
      data: {
        title: dto.title ?? existing.title,
        content: dto.content ?? existing.content,
        tags: dto.tags ?? existing.tags,
      },
    });

    let embeddingStatus = 'UNCHANGED';
    if (dto.content !== undefined && dto.content !== existing.content) {
      await this.noteQueue.add('embed-note', {
        noteId: updatedNote.id,
      });
      embeddingStatus = 'PROCESSING';
    }

    return {
      message: 'Note updated successfully',
      note: updatedNote,
      embeddingStatus,
    };
  }

  async deleteNote(id: string) {
    await this.getNoteById(id);
    await this.prismaService.notes.delete({ where: { id } });

    return {
      message: 'Note and its vector chunks deleted successfully',
      id,
    };
  }

  async generateTagsForContent(dto: GenerateTagsDto) {
    const { object } = await this.aiService.generateObject({
      label: 'auto-tags',
      schema: AutoTagSchema,
      instructions:
        'Extract 2 to 4 short, lowercase single-word technical tags from the developer note.',
      prompt: dto.content,
      maxOutputTokens: 100,
    });

    return {
      tags: object.tags.map((t) => t.toLowerCase().trim()),
    };
  }

  async chatWithAssistant(message: string) {
    const result = await this.aiService.generateText({
      label: 'notes-agent',
      instructions:
        'You are DevVault AI, a developer notes assistant. Use search-notes to inspect existing notes and create-note when the user asks to save a new note. Keep your final reply concise.',
      prompt: message,
      tools: ['search-notes', 'create-note'],
      maxSteps: 5,
      maxOutputTokens: 250,
    });

    return {
      answer: result.text,
      toolsUsed: result.toolCalls?.map((call) => call.toolName) ?? [],
    };
  }

  streamChatWithAssistant(message: string): AiTextStream {
    return this.aiService.streamText({
      label: 'notes-agent',
      instructions:
        'You are DevVault AI, a developer notes assistant. Use search-notes to inspect existing notes and create-note when the user asks to save a new note. Keep your final reply concise.',
      prompt: message,
      tools: ['search-notes', 'create-note'],
      maxSteps: 5,
      maxOutputTokens: 250,
    });
  }
}