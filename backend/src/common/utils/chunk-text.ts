export function chunkText(text: string, maxChunkSize = 500): string[] {
  const normalized = text.trim();
  if (!normalized) return [];
  if (maxChunkSize <= 0) return [normalized];

  const hardChunks: string[] = [];
  for (let start = 0; start < normalized.length; start += maxChunkSize) {
    hardChunks.push(normalized.slice(start, start + maxChunkSize).trim());
  }

  return hardChunks.filter(Boolean);
}
