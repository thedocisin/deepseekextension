"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_SAME_TOOL_SIGNATURE_LIMIT = exports.DEFAULT_NO_PROGRESS_LIMIT = void 0;
exports.initialLoopState = initialLoopState;
exports.toolCallSignature = toolCallSignature;
exports.evaluateLoopProgress = evaluateLoopProgress;
exports.DEFAULT_NO_PROGRESS_LIMIT = 6;
exports.DEFAULT_SAME_TOOL_SIGNATURE_LIMIT = 4;
function initialLoopState() {
    return {
        consecutiveNoProgress: 0,
        consecutiveSameToolSignature: 0,
        consecutiveSameResultSize: 0,
        lastToolSignature: '',
        lastResultSize: -1
    };
}
function toolCallSignature(calls) {
    if (!calls.length)
        return '';
    return calls
        .map((c) => `${String(c.function?.name || '')}:${String(c.function?.arguments || '')}`)
        .join('||');
}
function evaluateLoopProgress(prev, params, limits) {
    const noProgressLimit = Math.max(1, Math.floor(Number(limits?.noProgressLimit ?? exports.DEFAULT_NO_PROGRESS_LIMIT)));
    const sameToolSignatureLimit = Math.max(1, Math.floor(Number(limits?.sameToolSignatureLimit ?? exports.DEFAULT_SAME_TOOL_SIGNATURE_LIMIT)));
    if (params.hadFinalText) {
        return { stop: false, next: initialLoopState() };
    }
    const signature = params.hadToolCalls ? toolCallSignature(params.toolCalls) : '';
    const sameTool = params.hadToolCalls && signature && signature === prev.lastToolSignature;
    const resultSize = Number.isFinite(Number(params.resultSize)) ? Math.max(0, Number(params.resultSize)) : -1;
    const sameResultSize = params.hadToolCalls && resultSize >= 0 && prev.lastResultSize >= 0 && resultSize === prev.lastResultSize;
    const materialResultChange = params.hadToolCalls &&
        resultSize >= 0 &&
        prev.lastResultSize >= 0 &&
        Math.abs(resultSize - prev.lastResultSize) >= 64;
    const next = {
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
