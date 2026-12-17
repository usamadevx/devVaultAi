import {
  ArgumentsHost,
  Catch,
  ConflictException,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import type { Request, Response } from 'express';

type CaughtException = HttpException | Prisma.PrismaClientKnownRequestError;

@Catch(HttpException, Prisma.PrismaClientKnownRequestError)
export class GlobalExceptionFilter implements ExceptionFilter<CaughtException> {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: CaughtException, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    const httpException =
      exception instanceof HttpException
        ? exception
        : mapPrismaException(exception, this.logger);

    response
      .status(httpException.getStatus())
      .json(createErrorResponse(httpException, request.path));
  }
}

export function mapPrismaException(
  exception: Prisma.PrismaClientKnownRequestError,
  logger = new Logger(GlobalExceptionFilter.name),
): HttpException {
  switch (exception.code) {
    case 'P2002':
      return new ConflictException(
        'A record with these details already exists.',
      );
    case 'P2003':
      return new ConflictException(
        'This operation conflicts with a related record.',
      );
    case 'P2025':
      return new NotFoundException('The requested record was not found.');
    default:
      logger.error(
        `Unhandled Prisma error code: ${exception.code}`,
        exception.stack,
      );
      return new InternalServerErrorException(
        'An unexpected database error occurred.',
      );
  }
}

function createErrorResponse(exception: HttpException, path: string) {
  const statusCode = exception.getStatus();
  const body = exception.getResponse();
  const bodyObject =
    typeof body === 'object' && body !== null
      ? (body as { message?: unknown; error?: unknown })
      : undefined;
  const rawMessage = typeof body === 'string' ? body : bodyObject?.message;
  const message =
    typeof rawMessage === 'string' ||
    (Array.isArray(rawMessage) &&
      rawMessage.every((item) => typeof item === 'string'))
      ? rawMessage
      : exception.message;
  const error =
    typeof bodyObject?.error === 'string'
      ? bodyObject.error
      : (HttpStatus[statusCode]?.replaceAll('_', ' ') ?? 'HTTP Error');

  return {
    statusCode,
    error,
    message,
    timestamp: new Date().toISOString(),
    path,
  };
}
