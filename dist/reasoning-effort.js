"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.mapNativeReasoningEffort = mapNativeReasoningEffort;
function mapNativeReasoningEffort(effort) {
    const value = String(effort || '').toLowerCase();
    if (value === 'low')
        return { thinkingType: 'disabled' };
    if (value === 'high')
        return { thinkingType: 'enabled', reasoningEffort: 'max' };
    return { thinkingType: 'enabled', reasoningEffort: 'high' };
}
