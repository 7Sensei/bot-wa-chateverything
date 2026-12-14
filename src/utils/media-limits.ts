const MEGABYTE = 1024 * 1024;

export const IMAGE_AUDIO_MAX_BYTES = 10 * MEGABYTE;
export const VIDEO_GIF_MAX_BYTES = 15 * MEGABYTE;

export type MediaSizeClass = 'gambar/audio' | 'video/GIF';

export function assertMediaBufferSize(buffer: Buffer, mediaClass: MediaSizeClass): void {
  const maxBytes = mediaClass === 'video/GIF' ? VIDEO_GIF_MAX_BYTES : IMAGE_AUDIO_MAX_BYTES;
  if (buffer.length > maxBytes) {
    const maxMegabytes = maxBytes / MEGABYTE;
    throw new Error(`Ukuran ${mediaClass} melebihi batas maksimal ${maxMegabytes} MB.`);
  }
}

export function isVideoOrGifBuffer(buffer: Buffer): boolean {
  if (
    buffer.toString('ascii', 0, 3) === 'GIF' ||
    buffer.toString('ascii', 4, 8) === 'ftyp' ||
    buffer.toString('ascii', 0, 3) === 'FLV' ||
    (buffer.toString('ascii', 0, 4) === 'RIFF' &&
      buffer.toString('ascii', 8, 11) === 'AVI') ||
    (buffer.length >= 4 && buffer.readUInt32BE(0) === 0x1a45dfa3) ||
    (buffer.length >= 4 &&
      buffer[0] === 0 &&
      buffer[1] === 0 &&
      buffer[2] === 1 &&
      (buffer[3] === 0xba || buffer[3] === 0xb3))
  ) {
    return true;
  }

  if (
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    let offset = 12;
    while (offset + 8 <= buffer.length) {
      const chunk = buffer.toString('ascii', offset, offset + 4);
      const chunkSize = buffer.readUInt32LE(offset + 4);
      const body = offset + 8;
      if (body + chunkSize > buffer.length) break;
      if (chunk === 'ANMF' || (chunk === 'VP8X' && (buffer[body]! & 0x02) !== 0)) {
        return true;
      }
      offset = body + chunkSize + (chunkSize % 2);
    }
  }

  return false;
}
