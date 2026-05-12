export type NativeReasoningEffort = 'low' | 'medium' | 'high' | undefined;
export type DeepSeekThinkingType = 'enabled' | 'disabled';
export type DeepSeekReasoningEffort = 'high' | 'max' | undefined;

export function mapNativeReasoningEffort(
  effort: NativeReasoningEffort
): { thinkingType: DeepSeekThinkingType; reasoningEffort?: DeepSeekReasoningEffort } {
  const value = String(effort || '').toLowerCase();
  if (value === 'low') return { thinkingType: 'disabled' };
  if (value === 'high') return { thinkingType: 'enabled', reasoningEffort: 'max' };
  return { thinkingType: 'enabled', reasoningEffort: 'high' };
}
