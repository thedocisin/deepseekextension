export type ThinkingType = 'enabled' | 'disabled';
export type ReasoningEffort = 'high' | 'max';
export type ThinkingConfig = { thinkingType: ThinkingType; reasoningEffort?: ReasoningEffort };

export function deriveThinkingConfig(modelId: string): ThinkingConfig {
  const [, variant] = String(modelId || '').split('::');
  if (variant === 'thinking-off') return { thinkingType: 'disabled' };
  if (variant === 'thinking-max') return { thinkingType: 'enabled', reasoningEffort: 'max' };
  return { thinkingType: 'enabled', reasoningEffort: 'high' };
}
