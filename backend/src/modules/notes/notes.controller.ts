import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { NotesService } from './notes.service.js';
import { CreateNoteDto } from './dto/create-note.dto.js';
import { AskNoteDto } from './dto/ask-note.dto.js';
import { UpdateNoteDto } from './dto/update-note.dto.js';
import { GenerateTagsDto } from './dto/generate-tags.dto.js';
import { ChatNoteDto } from './dto/chat-note.dto.js';

@Controller('notes')
export class NotesController {
  constructor(private readonly notesService: NotesService) {}

  @Get('ask')
  askNotes(@Query({ schema: AskNoteDto.schema }) query: AskNoteDto) {
    return this.notesService.askNotes(query.q);
  }

  @Get()
  getAllNotes() {
    return this.notesService.getAllNotes();
  }

  @Post('chat')
  chatWithAssistant(@Body({ schema: ChatNoteDto.schema }) body: ChatNoteDto) {
    return this.notesService.chatWithAssistant(body.message);
  }

  @Post('chat/stream')
  async streamChatWithAssistant(
    @Body({ schema: ChatNoteDto.schema }) body: ChatNoteDto,
    @Res() response: Response,
  ): Promise<void> {
    await this.notesService
      .streamChatWithAssistant(body.message)
      .pipeUIMessageStreamToResponse(response, {
        errorText: () => 'The assistant could not complete this request.',
      });
  }

  @Get('queue')
  getQueueStatus() {
    return this.notesService.getQueueStatus();
  }

  @Post('generate-tags')
  generateTags(
    @Body({ schema: GenerateTagsDto.schema }) dto: GenerateTagsDto,
  ) {
    return this.notesService.generateTagsForContent(dto);
  }

  @Post()
  createNote(
    @Body({ schema: CreateNoteDto.schema }) createNoteDto: CreateNoteDto,
  ) {
    return this.notesService.createNote(createNoteDto);
  }

  @Get(':id')
  getNoteById(@Param('id') id: string) {
    return this.notesService.getNoteById(id);
  }

  @Patch(':id')
  updateNote(
    @Param('id') id: string,
    @Body({ schema: UpdateNoteDto.schema }) dto: UpdateNoteDto,
  ) {
    return this.notesService.updateNote(id, dto);
  }

  @Delete(':id')
  deleteNote(@Param('id') id: string) {
    return this.notesService.deleteNote(id);
  }
}
