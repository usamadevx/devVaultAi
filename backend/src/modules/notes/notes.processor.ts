import { Processor, WorkerHost, OnWorkerEvent } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { InternalServerErrorException, Logger } from '@nestjs/common';
import { AiService } from '@nestjs/ai';
import { PrismaService } from '../../database/prisma.service.js';
import { chunkText } from '../../common/utils/chunk-text.js';

@Processor('note-processing')
export class NotesProcessor extends WorkerHost {
  private readonly logger = new Logger(NotesProcessor.name);

  constructor(
    private readonly prismaService: PrismaService,
    private readonly aiService: AiService,
  ) {
    super();
  }

  async process(job: Job<{ noteId: string }>) {
    switch (job.name) {
      case 'embed-note': {
        const { noteId } = job.data;
        const note = await this.prismaService.notes.findUnique({
          where: { id: noteId },
          select: { content: true },
        });

        if (!note) {
          this.logger.warn(`Skipping embedding job for deleted note ${noteId}`);
          return { noteId, chunksCreated: 0 };
        }

        const { content } = note;
        const chunks = chunkText(content);

        const { embeddings } = await this.aiService.embedMany({
          label: 'note-embeddings',
          values: chunks,
        });

        if (embeddings.length !== chunks.length) {
          throw new InternalServerErrorException(
            'Embedding provider returned an unexpected number of vectors.',
          );
        }

        await this.prismaService.$executeRaw`
          DELETE FROM "NoteChunk" WHERE "noteId" = ${noteId}
        `;

        for (let i = 0; i < chunks.length; i++) {
          const vectorString = `[${embeddings[i].join(',')}]`;
          await this.prismaService.$executeRaw`
            INSERT INTO "NoteChunk" ("id", "noteId", "content", "embedding")
            VALUES (gen_random_uuid(), ${noteId}, ${chunks[i]}, ${vectorString}::vector)
          `;
        }

        return { noteId, chunksCreated: chunks.length };
      }

      default:
        throw new Error(`Unknown note-processing job: ${job.name}`);
    }
  }

  @OnWorkerEvent('active')
  onActive(job: Job) {
    this.logger.log(`Processing job ${job.id} (${job.name})...`);
  }

  @OnWorkerEvent('completed')
  onCompleted(job: Job) {
    this.logger.log(`Completed job ${job.id} (${job.name})`);
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job | undefined, err: Error) {
    this.logger.error(`Failed job ${job?.id} (${job?.name}): ${err.message}`);
  }
}