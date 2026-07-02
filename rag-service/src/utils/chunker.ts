import { config } from '../config';

export interface Chunk {
  content: string;
  index: number;
}

/**
 * Split text into chunks using recursive character splitting.
 * Tries to split on paragraph boundaries first, then sentences, then characters.
 */
export function splitTextIntoChunks(
  text: string,
  chunkSize?: number,
  chunkOverlap?: number
): Chunk[] {
  const size = chunkSize || config.chunking.size;
  const overlap = chunkOverlap || config.chunking.overlap;

  if (!text || text.trim().length === 0) {
    return [];
  }

  // If text is short enough, return as single chunk
  if (text.length <= size) {
    return [{ content: text.trim(), index: 0 }];
  }

  const separators = ['\n\n', '\n', '。', '！', '？', '. ', '! ', '? ', '；', '; ', ', ', '，'];
  const chunks: Chunk[] = [];
  let remaining = text;
  let index = 0;

  while (remaining.length > 0) {
    if (remaining.length <= size) {
      chunks.push({ content: remaining.trim(), index });
      break;
    }

    let splitPoint = -1;
    let chunk = '';

    // Try to find a natural split point
    for (const sep of separators) {
      const pos = remaining.lastIndexOf(sep, size);
      if (pos > size * 0.3) {
        splitPoint = pos + sep.length;
        chunk = remaining.substring(0, splitPoint);
        break;
      }
    }

    // If no natural split found, force split at chunk size
    if (splitPoint === -1) {
      splitPoint = size;
      chunk = remaining.substring(0, size);
    }

    if (chunk.trim()) {
      chunks.push({ content: chunk.trim(), index });
      index++;
    }

    // Move forward with overlap
    remaining = remaining.substring(splitPoint - overlap);
    if (remaining === chunk.substring(chunk.length - overlap)) {
      // Avoid infinite loop
      remaining = remaining.substring(overlap);
    }
  }

  return chunks;
}

/**
 * Estimate token count (rough approximation: ~4 chars per token for English, ~2 for Chinese)
 */
export function estimateTokens(text: string): number {
  let count = 0;
  for (const char of text) {
    if (char.charCodeAt(0) > 127) {
      count += 0.5; // CJK characters ~0.5-1 token each
    } else {
      count += 0.25; // English ~4 chars per token
    }
  }
  return Math.ceil(count);
}
