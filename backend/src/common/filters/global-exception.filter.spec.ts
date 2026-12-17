import { ConflictException, Logger, NotFoundException } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import { mapPrismaException } from './global-exception.filter.js';

describe('mapPrismaException', () => {
  const createPrismaError = (code: string) =>
    new Prisma.PrismaClientKnownRequestError('Prisma request failed', {
      code,
      clientVersion: '7.10.1',
    });

  it('maps unique constraint errors to a readable conflict', () => {
    const exception = mapPrismaException(createPrismaError('P2002'));

    expect(exception).toBeInstanceOf(ConflictException);
    expect(exception.getStatus()).toBe(409);
    expect(exception.getResponse()).toMatchObject({
      message: 'A record with these details already exists.',
    });
  });

  it('maps missing records to not found', () => {
    const exception = mapPrismaException(createPrismaError('P2025'));

    expect(exception).toBeInstanceOf(NotFoundException);
    expect(exception.getStatus()).toBe(404);
  });

  it('does not expose unrecognized Prisma error details', () => {
    const logger = new Logger('test');
    const logError = vi.spyOn(logger, 'error').mockImplementation(() => {});
    const exception = mapPrismaException(createPrismaError('P2999'), logger);

    expect(exception.getStatus()).toBe(500);
    expect(exception.getResponse()).toMatchObject({
      message: 'An unexpected database error occurred.',
    });
    expect(logError).toHaveBeenCalledWith(
      'Unhandled Prisma error code: P2999',
      expect.any(String),
    );
  });
});
