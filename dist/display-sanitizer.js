"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sanitizeAssistantDisplayText = sanitizeAssistantDisplayText;
function sanitizeAssistantDisplayText(text) {
    return String(text || '').trim();
}
