import { Test, TestingModule } from '@nestjs/testing';
import { NotesService } from './notes.service.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AiService } from '@nestjs/ai';
import { getQueueToken } from '@nestjs/bullmq';

describe('NotesService', () => {
  let service: NotesService;
  const note = {
    id: 'note-1',
    title: 'A note',
    content: 'Note content.',
    tags: [],
  };
  const prismaService = {
    notes: {
      create: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  };
  const aiService = {
    embedMany: vi.fn(),
    streamText: vi.fn(),
  };
  const noteQueue = {
    add: vi.fn(),
    getJobCounts: vi.fn(),
    getJobs: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    prismaService.notes.create.mockResolvedValue(note);
    prismaService.notes.findUnique.mockResolvedValue(note);
    prismaService.notes.update.mockResolvedValue({
      ...note,
      content: 'Updated content.',
    });
    noteQueue.add.mockResolvedValue({});
    noteQueue.getJobCounts.mockResolvedValue({
      wait: 0,
      active: 1,
      completed: 2,
      failed: 0,
      delayed: 0,
    });
    noteQueue.getJobs.mockResolvedValue([
      {
        id: 'job-1',
        name: 'embed-note',
        timestamp: 100,
        attemptsMade: 1,
        opts: { attempts: 3 },
        getState: vi.fn().mockResolvedValue('active'),
        data: { noteId: 'note-1', content: 'private note content' },
      },
    ]);
    aiService.streamText.mockReturnValue({ textStream: {} });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotesService,
        { provide: PrismaService, useValue: prismaService },
        { provide: AiService, useValue: aiService },
        { provide: getQueueToken('note-processing'), useValue: noteQueue },
      ],
    }).compile();

    service = module.get<NotesService>(NotesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('creates a note and queues its embedding without storing note content in Redis', async () => {
    const result = await service.createNote({
      title: 'A note',
      content: 'Note content.',
      tags: [],
    });

    expect(result).toMatchObject({
      message: 'Note saved. Embeddings are being generated in the background.',
      note,
      embeddingStatus: 'PROCESSING',
    });
    expect(prismaService.notes.create).toHaveBeenCalledWith({
      data: { title: 'A note', content: 'Note content.', tags: [] },
    });
    expect(noteQueue.add).toHaveBeenCalledWith('embed-note', {
      noteId: 'note-1',
    });
  });

  it('queues a new embedding when note content changes', async () => {
    const result = await service.updateNote('note-1', {
      content: 'Updated content.',
    });

    expect(result.embeddingStatus).toBe('PROCESSING');
    expect(noteQueue.add).toHaveBeenCalledWith('embed-note', {
      noteId: 'note-1',
    });
  });

  it('returns queue counts and sanitized recent job details', async () => {
    const result = await service.getQueueStatus();

    expect(result).toEqual({
      counts: {
        wait: 0,
        active: 1,
        completed: 2,
        failed: 0,
        delayed: 0,
      },
      recentJobs: [
        {
          id: 'job-1',
          name: 'embed-note',
          state: 'active',
          timestamp: 100,
          attemptsMade: 1,
          attempts: 3,
        },
      ],
    });
    expect(JSON.stringify(result)).not.toContain('private note content');
  });

  it('creates a streaming assistant response with the same tools as chat', () => {
    const stream = { textStream: {} };
    aiService.streamText.mockReturnValueOnce(stream);

    expect(service.streamChatWithAssistant('Summarize my notes')).toBe(stream);
    expect(aiService.streamText).toHaveBeenCalledWith(
      expect.objectContaining({
        label: 'notes-agent',
        prompt: 'Summarize my notes',
        tools: ['search-notes', 'create-note'],
      }),
    );
  });
});
