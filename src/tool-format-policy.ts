export const TOOL_FORMAT_FALLBACK_TEXT = 'Tool call format was invalid after one repair attempt. Please retry with strict JSON tool_calls.';

export function isDsmlLikeContent(content: string): boolean {
  const text = String(content || '');
  return /<[｜|]{0,2}DSML[｜|]{0,2}/i.test(text) || /<\s*read_file\b/i.test(text) || /<\s*run_in_terminal\b/i.test(text);
}

export function shouldIssueToolFormatRepair(content: string, issuedRepair: boolean): { repair: boolean; fallback?: string } {
  if (!isDsmlLikeContent(content)) return { repair: false };
  if (issuedRepair) return { repair: false, fallback: TOOL_FORMAT_FALLBACK_TEXT };
  return { repair: true };
}

