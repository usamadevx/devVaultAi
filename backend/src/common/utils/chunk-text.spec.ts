import { chunkText } from './chunk-text.js';

describe('chunkText', () => {
  it('returns an empty list for blank text', () => {
    expect(chunkText('   ')).toEqual([]);
  });

  it('splits text into bounded chunks', () => {
    expect(chunkText('123456789', 4)).toEqual(['1234', '5678', '9']);
  });

  it('trims text and returns one chunk when it fits', () => {
    expect(chunkText('  A short note.  ', 500)).toEqual(['A short note.']);
  });
});
