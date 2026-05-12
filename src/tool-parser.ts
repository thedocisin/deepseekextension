export type ToolCall = { id: string; type: 'function'; function: { name: string; arguments: string } };

export function parseToolCallArguments(raw: string): { filePath?: string; startLine?: number; endLine?: number } {
  const parsed = JSON.parse(raw || '{}') as { filePath?: unknown; startLine?: unknown; endLine?: unknown };
  const out: { filePath?: string; startLine?: number; endLine?: number } = {};
  if (typeof parsed.filePath === 'string') out.filePath = parsed.filePath;
  if (typeof parsed.startLine === 'number' && Number.isFinite(parsed.startLine)) out.startLine = Math.floor(parsed.startLine);
  if (typeof parsed.endLine === 'number' && Number.isFinite(parsed.endLine)) out.endLine = Math.floor(parsed.endLine);
  return out;
}
