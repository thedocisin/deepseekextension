"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseToolCallArguments = parseToolCallArguments;
function parseToolCallArguments(raw) {
    const parsed = JSON.parse(raw || '{}');
    const out = {};
    if (typeof parsed.filePath === 'string')
        out.filePath = parsed.filePath;
    if (typeof parsed.startLine === 'number' && Number.isFinite(parsed.startLine))
        out.startLine = Math.floor(parsed.startLine);
    if (typeof parsed.endLine === 'number' && Number.isFinite(parsed.endLine))
        out.endLine = Math.floor(parsed.endLine);
    return out;
}
