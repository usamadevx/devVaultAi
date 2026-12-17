import { Test, TestingModule } from '@nestjs/testing';
import {
  INestApplication,
  StandardSchemaValidationPipe,
  VersioningType,
} from '@nestjs/common';
import { AiService } from '@nestjs/ai';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { PrismaService } from '../src/database/prisma.service.js';

const note = {
  id: 'note-1',
  title: 'A note',
  content: 'Note content.',
  tags: ['work'],
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-01T00:00:00.000Z'),
};

const updatedNote = {
  ...note,
  title: 'Updated note',
  content: 'Updated content.',
  tags: ['updated'],
};

const createPrismaMock = () => ({
  notes: {
    create: vi.fn().mockResolvedValue(note),
    findMany: vi.fn().mockResolvedValue([note]),
    findUnique: vi.fn().mockResolvedValue(note),
    update: vi.fn().mockResolvedValue(updatedNote),
    delete: vi.fn().mockResolvedValue(note),
  },
  $executeRaw: vi.fn().mockResolvedValue(1),
  $queryRaw: vi.fn().mockResolvedValue([]),
});

const createAiServiceMock = () => ({
  embedMany: vi.fn().mockResolvedValue({ embeddings: [[0.1, 0.2]] }),
  embed: vi.fn().mockResolvedValue({ embedding: [0.1, 0.2] }),
  generateText: vi.fn().mockResolvedValue({ text: 'A grounded answer.' }),
  generateObject: vi.fn().mockResolvedValue({ object: { tags: ['NestJS', ' prisma '] } }),
});

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;
  let prismaMock: ReturnType<typeof createPrismaMock>;
  let aiServiceMock: ReturnType<typeof createAiServiceMock>;

  beforeEach(async () => {
    prismaMock = createPrismaMock();
    aiServiceMock = createAiServiceMock();

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prismaMock)
      .overrideProvider(AiService)
      .useValue(aiServiceMock)
      .compile();

    app = moduleFixture.createNestApplication();
    app.enableVersioning({
      type: VersioningType.URI,
      defaultVersion: '1',
    });
    app.useGlobalPipes(new StandardSchemaValidationPipe());
    await app.init();
  });

  it('/v1 (GET)', () => {
    return request(app.getHttpServer())
      .get('/v1')
      .expect(200)
      .expect('Hello World!');
  });

  it('does not expose the unversioned route', () => {
    return request(app.getHttpServer()).get('/').expect(404);
  });

  it('validates chat input and sends valid messages to the assistant', async () => {
    await request(app.getHttpServer())
      .post('/v1/notes/chat')
      .send({ message: '' })
      .expect(400);

    expect(aiServiceMock.generateText).not.toHaveBeenCalled();

    await request(app.getHttpServer())
      .post('/v1/notes/chat')
      .send({ message: 'Summarize my notes' })
      .expect(201, {
        answer: 'A grounded answer.',
        toolsUsed: [],
      });

    expect(aiServiceMock.generateText).toHaveBeenCalledWith(
      expect.objectContaining({
        label: 'notes-agent',
        prompt: 'Summarize my notes',
        tools: ['search-notes', 'create-note'],
      }),
    );
  });

  it('validates tag generation input and returns normalized tags', async () => {
    await request(app.getHttpServer())
      .post('/v1/notes/generate-tags')
      .send({ content: 'short' })
      .expect(400);

    expect(aiServiceMock.generateObject).not.toHaveBeenCalled();

    await request(app.getHttpServer())
      .post('/v1/notes/generate-tags')
      .send({ content: 'A technical note about NestJS and Prisma.' })
      .expect(201, { tags: ['nestjs', 'prisma'] });

    expect(aiServiceMock.generateObject).toHaveBeenCalledTimes(1);
  });

  it('creates a note and defaults missing tags to an empty list', async () => {
    const response = await request(app.getHttpServer())
      .post('/v1/notes')
      .send({ title: 'A note', content: 'Note content.' })
      .expect(201);

    expect(response.body).toMatchObject({
      message: 'Note saved and embedded successfully',
      note: { id: 'note-1', title: 'A note', tags: ['work'] },
      chunksCreated: 1,
    });
    expect(prismaMock.notes.create).toHaveBeenCalledWith({
      data: { title: 'A note', content: 'Note content.', tags: [] },
    });
    expect(aiServiceMock.embedMany).toHaveBeenCalledWith({
      label: 'note-embeddings',
      values: ['Note content.'],
    });
    expect(prismaMock.$executeRaw).toHaveBeenCalledTimes(1);
  });

  it('rejects a short title before calling persistence', async () => {
    const response = await request(app.getHttpServer())
      .post('/v1/notes')
      .send({ title: 'x', content: 'Note content' })
      .expect(400);

    expect(response.body).toMatchObject({
      statusCode: 400,
      error: 'Bad Request',
      path: '/v1/notes',
    });
    expect(response.body.message).toEqual([expect.stringContaining('title:')]);
    expect(Number.isNaN(Date.parse(response.body.timestamp))).toBe(false);
    expect(prismaMock.notes.create).not.toHaveBeenCalled();
  });

  it('rejects invalid create fields and tag types', async () => {
    for (const body of [
      { title: 'A note', content: 'x' },
      { title: 42, content: 'Note content' },
      { title: 'A note', content: 'Note content', tags: 'work' },
    ]) {
      const response = await request(app.getHttpServer())
        .post('/v1/notes')
        .send(body)
        .expect(400);

      expect(response.body).toMatchObject({
        statusCode: 400,
        error: 'Bad Request',
        path: '/v1/notes',
      });
    }

    expect(prismaMock.notes.create).not.toHaveBeenCalled();
  });

  it('returns notes and handles an empty collection', async () => {
    await request(app.getHttpServer())
      .get('/v1/notes')
      .expect(200)
      .expect(({ body }) => {
        expect(body).toHaveLength(1);
        expect(body[0]).toMatchObject({ id: 'note-1', title: 'A note' });
      });

    prismaMock.notes.findMany.mockResolvedValueOnce([]);

    await request(app.getHttpServer()).get('/v1/notes').expect(200, []);
  });

  it('returns a note by id and formats missing records as 404', async () => {
    await request(app.getHttpServer())
      .get('/v1/notes/note-1')
      .expect(200)
      .expect(({ body }) => expect(body).toMatchObject({ id: 'note-1' }));

    prismaMock.notes.findUnique.mockResolvedValueOnce(null);

    const response = await request(app.getHttpServer())
      .get('/v1/notes/missing')
      .expect(404);

    expect(response.body).toMatchObject({
      statusCode: 404,
      error: 'Not Found',
      path: '/v1/notes/missing',
    });
  });

  it('updates only the requested fields without re-embedding unchanged content', async () => {
    prismaMock.notes.update.mockResolvedValueOnce({
      ...note,
      title: 'Updated note',
    });

    await request(app.getHttpServer())
      .patch('/v1/notes/note-1')
      .send({ title: 'Updated note' })
      .expect(200)
      .expect(({ body }) => {
        expect(body).toMatchObject({
          message: 'Note updated successfully',
          chunksUpdated: false,
        });
        expect(body.note).toMatchObject({
          title: 'Updated note',
          content: note.content,
          tags: note.tags,
        });
      });

    expect(prismaMock.notes.update).toHaveBeenCalledWith({
      where: { id: 'note-1' },
      data: { title: 'Updated note', content: note.content, tags: note.tags },
    });
    expect(aiServiceMock.embedMany).not.toHaveBeenCalled();
  });

  it('replaces embeddings when note content changes', async () => {
    await request(app.getHttpServer())
      .patch('/v1/notes/note-1')
      .send({ content: 'Updated content.' })
      .expect(200)
      .expect(({ body }) => {
        expect(body.chunksUpdated).toBe(true);
      });

    expect(prismaMock.$executeRaw).toHaveBeenCalledTimes(2);
    expect(aiServiceMock.embedMany).toHaveBeenCalledWith({
      label: 'update-note-embeddings',
      values: ['Updated content.'],
    });
  });

  it('rejects empty update values before changing the note', async () => {
    const response = await request(app.getHttpServer())
      .patch('/v1/notes/note-1')
      .send({ content: '' })
      .expect(400);

    expect(response.body).toMatchObject({
      statusCode: 400,
      error: 'Bad Request',
      path: '/v1/notes/note-1',
    });
    expect(prismaMock.notes.update).not.toHaveBeenCalled();
  });

  it('deletes an existing note and returns 404 for a missing note', async () => {
    await request(app.getHttpServer())
      .delete('/v1/notes/note-1')
      .expect(200, {
        message: 'Note and its vector chunks deleted successfully',
        id: 'note-1',
      });

    prismaMock.notes.findUnique.mockResolvedValueOnce(null);

    await request(app.getHttpServer())
      .delete('/v1/notes/missing')
      .expect(404);
    expect(prismaMock.notes.delete).toHaveBeenCalledTimes(1);
  });

  it('validates ask queries and returns an empty result when no chunks match', async () => {
    const invalidResponse = await request(app.getHttpServer())
      .get('/v1/notes/ask')
      .query({ q: 'x' })
      .expect(400);

    expect(invalidResponse.body.path).toBe('/v1/notes/ask');
    expect(aiServiceMock.embed).not.toHaveBeenCalled();

    await request(app.getHttpServer())
      .get('/v1/notes/ask')
      .query({ q: 'unmatched question' })
      .expect(200, {
        answer: 'I could not find any relevant notes in your vault for this question.',
        sources: [],
      });
  });

  it('does not generate an answer when the best match is below the relevance threshold', async () => {
    prismaMock.$queryRaw.mockResolvedValueOnce([
      {
        id: 'chunk-1',
        noteId: 'note-1',
        content: 'Irrelevant text',
        noteTitle: 'A note',
        similarity: 0.349,
      },
    ]);

    const response = await request(app.getHttpServer())
      .get('/v1/notes/ask')
      .query({ q: 'search question' })
      .expect(200);

    expect(response.body.sources).toEqual([]);
    expect(aiServiceMock.generateText).not.toHaveBeenCalled();
  });

  it('returns generated answers and source details at the relevance boundary', async () => {
    prismaMock.$queryRaw.mockResolvedValueOnce([
      {
        id: 'chunk-1',
        noteId: 'note-1',
        content: 'Relevant text',
        noteTitle: 'A note',
        similarity: 0.35,
      },
    ]);

    const response = await request(app.getHttpServer())
      .get('/v1/notes/ask')
      .query({ q: 'search question' })
      .expect(200);

    expect(response.body).toEqual({
      answer: 'A grounded answer.',
      sources: [
        {
          noteId: 'note-1',
          title: 'A note',
          similarity: 0.35,
          snippet: 'Relevant text',
        },
      ],
    });
    expect(aiServiceMock.generateText).toHaveBeenCalledTimes(1);
  });

  afterEach(async () => {
    await app.close();
  });
});
