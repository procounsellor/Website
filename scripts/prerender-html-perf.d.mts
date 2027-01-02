export function moveQueryStateToBodyEnd(html: string): { html: string; moved: boolean };
export function shieldEmails(html: string): { html: string; shielded: boolean };
export function dropRuntimeModulePreloads(html: string): { html: string; count: number };
export function addImageDimensions(html: string, sizeOf: (path: string) => { width: number; height: number } | null): { html: string; count: number };
