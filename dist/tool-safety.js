"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.normalizeTerminalCommand = normalizeTerminalCommand;
exports.firstToken = firstToken;
exports.isAllowedTerminalCommand = isAllowedTerminalCommand;
function normalizeTerminalCommand(command) {
    const cmd = String(command || '').trim();
    return cmd.replace(/\bgit\s+stat\b/gi, 'git status');
}
function firstToken(command) {
    return String(command || '').trim().split(/\s+/)[0] || '';
}
function isAllowedTerminalCommand(command, allowedCommands) {
    const cmd = String(command || '').trim();
    if (!cmd)
        return false;
    const first = firstToken(cmd);
    if (!first || first !== cmd)
        return false;
    if (!allowedCommands || !allowedCommands.length)
        return true;
    return allowedCommands.includes(first);
}
