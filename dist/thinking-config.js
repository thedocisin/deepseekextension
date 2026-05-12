"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.deriveThinkingConfig = deriveThinkingConfig;
function deriveThinkingConfig(modelId) {
    const [, variant] = String(modelId || '').split('::');
    if (variant === 'thinking-off')
        return { thinkingType: 'disabled' };
    if (variant === 'thinking-max')
        return { thinkingType: 'enabled', reasoningEffort: 'max' };
    return { thinkingType: 'enabled', reasoningEffort: 'high' };
}
