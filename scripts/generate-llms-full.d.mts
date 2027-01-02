export function decodeEntities(s: string): string;
export function parseLlmsLinks(txt: string): { title: string; url: string; path: string }[];
export function redactPhones(s: string): string;
export function pageToMarkdown(html: string, opts?: { headingsOnly?: boolean }): string;
export function buildLlmsFull(llmsTxt: string, readPage: (path: string) => string | null, today: string): string;
