export function sanitizeAssistantDisplayText(text: string): string {
  return String(text || '').trim();
}
