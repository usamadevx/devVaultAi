import { Test, TestingModule } from '@nestjs/testing';
import { NotesController } from './notes.controller.js';
import { NotesService } from './notes.service.js';

describe('NotesController', () => {
  let controller: NotesController;
  const notesService = {
    createNote: vi.fn(),
    getQueueStatus: vi.fn(),
    streamChatWithAssistant: vi.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [NotesController],
      providers: [{ provide: NotesService, useValue: notesService }],
    }).compile();

    controller = module.get<NotesController>(NotesController);
    vi.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('passes the validated note body to the service', async () => {
    const body = { title: 'A note', content: 'Note content' };

    await controller.createNote(body);

    expect(notesService.createNote).toHaveBeenCalledWith(body);
  });

  it('returns queue status from the notes service', async () => {
    notesService.getQueueStatus.mockResolvedValue({ counts: {}, recentJobs: [] });

    await expect(controller.getQueueStatus()).resolves.toEqual({
      counts: {},
      recentJobs: [],
    });
  });

  it('pipes the assistant UI message stream to the HTTP response', async () => {
    const streamResponse = {
      pipeUIMessageStreamToResponse: vi.fn().mockResolvedValue(undefined),
    };
    notesService.streamChatWithAssistant.mockReturnValue(streamResponse);
    const response = {} as import('express').Response;

    await controller.streamChatWithAssistant(
      { message: 'Summarize my notes' },
      response,
    );

    expect(notesService.streamChatWithAssistant).toHaveBeenCalledWith(
      'Summarize my notes',
    );
    expect(streamResponse.pipeUIMessageStreamToResponse).toHaveBeenCalledWith(
      response,
      {
        errorText: expect.any(Function),
      },
    );
  });
});
