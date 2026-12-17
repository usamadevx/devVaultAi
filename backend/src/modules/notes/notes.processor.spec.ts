import { AiService } from '@nestjs/ai';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../../database/prisma.service.js';
import { NotesProcessor } from './notes.processor.js';

describe('NotesProcessor', () => {
  let processor: NotesProcessor;
  const prismaService = {
    notes: {
      findUnique: vi.fn(),
    },
    $executeRaw: vi.fn(),
  };
  const aiService = {
    embedMany: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    prismaService.notes.findUnique.mockResolvedValue({
      content: 'Current note content.',
    });
    prismaService.$executeRaw.mockResolvedValue(1);
    aiService.embedMany.mockResolvedValue({ embeddings: [[0.1, 0.2]] });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotesProcessor,
        { provide: PrismaService, useValue: prismaService },
        { provide: AiService, useValue: aiService },
      ],
    }).compile();

    processor = module.get<NotesProcessor>(NotesProcessor);
  });

  it('loads the latest note content from persistence before embedding', async () => {
    const result = await processor.process({
      name: 'embed-note',
      data: { noteId: 'note-1' },
    } as never);

    expect(prismaService.notes.findUnique).toHaveBeenCalledWith({
      where: { id: 'note-1' },
      select: { content: true },
    });
    expect(aiService.embedMany).toHaveBeenCalledWith({
      label: 'note-embeddings',
      values: ['Current note content.'],
    });
    expect(result).toEqual({ noteId: 'note-1', chunksCreated: 1 });
  });

  it('skips a job when the note has been deleted', async () => {
    prismaService.notes.findUnique.mockResolvedValueOnce(null);

    await expect(
      processor.process({
        name: 'embed-note',
        data: { noteId: 'deleted-note' },
      } as never),
    ).resolves.toEqual({ noteId: 'deleted-note', chunksCreated: 0 });

    expect(aiService.embedMany).not.toHaveBeenCalled();
  });

  it('fails unsupported job names so BullMQ can mark them as failed', async () => {
    await expect(
      processor.process({ name: 'unknown', data: {} } as never),
    ).rejects.toThrow('Unknown note-processing job: unknown');
  });
});
