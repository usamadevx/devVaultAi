import { AiModule } from '@nestjs/ai';
import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { createOpenAICompatible } from '@ai-sdk/openai-compatible';
import { GlobalExceptionFilter } from './common/filters/global-exception.filter.js';
import { NotesModule } from './modules/notes/notes.module.js';
import { BullModule } from '@nestjs/bullmq';
const ollama = createOpenAICompatible({
  name: 'ollama',
  baseURL: process.env.OLLAMA_BASE_URL ?? 'http://localhost:11434/v1',
  supportsStructuredOutputs: true,
});

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    BullModule.forRoot({
      connection: {
        host: process.env.REDIS_HOST || '127.0.0.1',
        port: Number(process.env.REDIS_PORT) || 6379,
      },
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000,
        },
        removeOnComplete: 50,
        removeOnFail: 100,
      },
    }),
    AiModule.forRoot({
      isGlobal: true,
      models: {
        default: ollama.chatModel(process.env.CHAT_MODEL ?? 'llama3.2'),
      },
      embeddingModels: {
        default: ollama.textEmbeddingModel(
          process.env.EMBEDDING_MODEL ?? 'nomic-embed-text',
        ),
      },
      defaults: {
        timeout: '180s',
        maxOutputTokens: 250,
        retry: { attempts: 2 },
      },
      embeddingDefaults: {
        timeout: '60s',
        retry: { attempts: 3 },
      },
    }),
    ConfigModule.forRoot({ isGlobal: true }),
    NotesModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_FILTER,
      useClass: GlobalExceptionFilter,
    },
  ],
})
export class AppModule {}
