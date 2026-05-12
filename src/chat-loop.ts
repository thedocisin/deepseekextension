import type { ToolCall } from './tool-parser';

export type LoopState = {
  consecutiveNoProgress: number;
  consecutiveSameToolSignature: number;
  consecutiveSameResultSize: number;
  lastToolSignature: string;
  lastResultSize: number;
};

export type LoopDecision = {
  stop: boolean;
  reason?: 'tool_storm' | 'no_progress';
  next: LoopState;
};

export const DEFAULT_NO_PROGRESS_LIMIT = 6;
export const DEFAULT_SAME_TOOL_SIGNATURE_LIMIT = 4;

export function initialLoopState(): LoopState {
  return {
    consecutiveNoProgress: 0,
    consecutiveSameToolSignature: 0,
    consecutiveSameResultSize: 0,
    lastToolSignature: '',
    lastResultSize: -1
  };
}

export function toolCallSignature(calls: readonly ToolCall[]): string {
  if (!calls.length) return '';
  return calls
    .map((c) => `${String(c.function?.name || '')}:${String(c.function?.arguments || '')}`)
    .join('||');
}

export function evaluateLoopProgress(
  prev: LoopState,
  params: { hadToolCalls: boolean; hadFinalText: boolean; toolCalls: readonly ToolCall[]; resultSize?: number },
  limits?: { noProgressLimit?: number; sameToolSignatureLimit?: number }
): LoopDecision {
  const noProgressLimit = Math.max(1, Math.floor(Number(limits?.noProgressLimit ?? DEFAULT_NO_PROGRESS_LIMIT)));
  const sameToolSignatureLimit = Math.max(
    1,
    Math.floor(Number(limits?.sameToolSignatureLimit ?? DEFAULT_SAME_TOOL_SIGNATURE_LIMIT))
  );

  if (params.hadFinalText) {
    return { stop: false, next: initialLoopState() };
  }

  const signature = params.hadToolCalls ? toolCallSignature(params.toolCalls) : '';
  const sameTool = params.hadToolCalls && signature && signature === prev.lastToolSignature;
  const resultSize = Number.isFinite(Number(params.resultSize)) ? Math.max(0, Number(params.resultSize)) : -1;
  const sameResultSize = params.hadToolCalls && resultSize >= 0 && prev.lastResultSize >= 0 && resultSize === prev.lastResultSize;
  const materialResultChange =
    params.hadToolCalls &&
    resultSize >= 0 &&
    prev.lastResultSize >= 0 &&
    Math.abs(resultSize - prev.lastResultSize) >= 64;

  const next: LoopState = {
    consecutiveNoProgress: params.hadToolCalls
      ? materialResultChange
        ? 0
        : prev.consecutiveNoProgress + 1
      : prev.consecutiveNoProgress,
    consecutiveSameToolSignature: params.hadToolCalls ? (sameTool ? prev.consecutiveSameToolSignature + 1 : 1) : 0,
    consecutiveSameResultSize: params.hadToolCalls ? (sameResultSize ? prev.consecutiveSameResultSize + 1 : 1) : 0,
    lastToolSignature: params.hadToolCalls ? signature : '',
    lastResultSize: params.hadToolCalls ? resultSize : -1
  };

  if (next.consecutiveSameToolSignature >= sameToolSignatureLimit) {
    return { stop: true, reason: 'tool_storm', next };
  }
  if (next.consecutiveNoProgress >= noProgressLimit) {
    return { stop: true, reason: 'no_progress', next };
  }
  return { stop: false, next };
}
