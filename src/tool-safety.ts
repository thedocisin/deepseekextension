export function normalizeTerminalCommand(command: string): string {
  const cmd = String(command || '').trim();
  return cmd.replace(/\bgit\s+stat\b/gi, 'git status');
}

export function firstToken(command: string): string {
  return String(command || '').trim().split(/\s+/)[0] || '';
}

export function isAllowedTerminalCommand(command: string, allowedCommands?: readonly string[]): boolean {
  const cmd = String(command || '').trim();
  if (!cmd) return false;
  const first = firstToken(cmd);
  if (!first || first !== cmd) return false;
  if (!allowedCommands || !allowedCommands.length) return true;
  return allowedCommands.includes(first);
}
