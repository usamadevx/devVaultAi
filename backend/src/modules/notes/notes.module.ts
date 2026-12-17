import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { NotesController } from './notes.controller.js';
import { NotesService } from './notes.service.js';
import { NotesTools } from './notes.tools.js';
import { NotesProcessor } from './notes.processor.js';
import { PrismaService } from '../../database/prisma.service.js';

@Module({
  imports: [
    BullModule.registerQueue({
      name: 'note-processing',
    }),
  ],
  controllers: [NotesController],
  providers: [NotesService, NotesTools, NotesProcessor , PrismaService],
})
export class NotesModule {}