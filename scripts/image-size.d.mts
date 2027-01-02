/** Pixel size from an image header: PNG, JPEG, WebP, GIF or SVG; null when unreadable. */
export function imageSize(buf: Buffer, ext: string): { width: number; height: number } | null;
