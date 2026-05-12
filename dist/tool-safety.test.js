"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const node_test_1 = __importDefault(require("node:test"));
const strict_1 = __importDefault(require("node:assert/strict"));
const tool_safety_1 = require("./tool-safety");
(0, node_test_1.default)('normalizes git stat typo to git status', () => {
    strict_1.default.equal((0, tool_safety_1.normalizeTerminalCommand)('git stat'), 'git status');
    strict_1.default.equal((0, tool_safety_1.normalizeTerminalCommand)('  git   stat   '), 'git status');
});
(0, node_test_1.default)('extracts first token deterministically', () => {
    strict_1.default.equal((0, tool_safety_1.firstToken)('git status -sb'), 'git');
    strict_1.default.equal((0, tool_safety_1.firstToken)('   npm test   '), 'npm');
    strict_1.default.equal((0, tool_safety_1.firstToken)(''), '');
});
(0, node_test_1.default)('allows only safe commands from explicit allowlist', () => {
    const allow = ['git', 'npm', 'node', 'ls'];
    strict_1.default.equal((0, tool_safety_1.isAllowedTerminalCommand)('git', allow), true);
    strict_1.default.equal((0, tool_safety_1.isAllowedTerminalCommand)('npm', allow), true);
    strict_1.default.equal((0, tool_safety_1.isAllowedTerminalCommand)('python', allow), false);
    strict_1.default.equal((0, tool_safety_1.isAllowedTerminalCommand)('gitx', allow), false);
});
(0, node_test_1.default)('rejects multi-token command input', () => {
    const allow = ['git', 'npm', 'node', 'ls'];
    strict_1.default.equal((0, tool_safety_1.isAllowedTerminalCommand)('git status', allow), false);
});
(0, node_test_1.default)('rejects empty commands', () => {
    strict_1.default.equal((0, tool_safety_1.isAllowedTerminalCommand)(''), false);
    strict_1.default.equal((0, tool_safety_1.isAllowedTerminalCommand)('   '), false);
});
(0, node_test_1.default)('exhaustive matrix: exact-command allowlist policy', () => {
    const allowed = ['git', 'npm', 'node', 'ls', 'cat', 'echo', 'pwd', 'date'];
    const disallowed = ['python', 'bash', 'sh', 'curl', 'wget', 'perl', 'ruby', 'gitx'];
    const invalidSuffixes = [' status', '\tstatus', ' --version', ' -la', ';whoami', ' && whoami'];
    let cases = 0;
    for (const base of allowed) {
        strict_1.default.equal((0, tool_safety_1.isAllowedTerminalCommand)(base, allowed), true, `expected allow for ${JSON.stringify(base)}`);
        cases++;
        for (const suffix of invalidSuffixes) {
            const cmd = `${base}${suffix}`.trim();
            strict_1.default.equal((0, tool_safety_1.isAllowedTerminalCommand)(cmd, allowed), false, `expected deny for ${JSON.stringify(cmd)}`);
            cases++;
        }
    }
    for (const base of disallowed) {
        strict_1.default.equal((0, tool_safety_1.isAllowedTerminalCommand)(base, allowed), false, `expected deny for ${JSON.stringify(base)}`);
        cases++;
        for (const suffix of invalidSuffixes) {
            const cmd = `${base}${suffix}`.trim();
            strict_1.default.equal((0, tool_safety_1.isAllowedTerminalCommand)(cmd, allowed), false, `expected deny for ${JSON.stringify(cmd)}`);
            cases++;
        }
    }
    // 8*(1+6) + 8*(1+6) = 112 deterministic combinations
    strict_1.default.equal(cases, 112);
});
(0, node_test_1.default)('exhaustive git stat normalization matrix', () => {
    const prefixes = ['', ' ', '  '];
    const infixes = [' ', '  ', '\t'];
    const suffixes = ['', ' ', '  '];
    const tails = ['', ' -sb', ' --short'];
    let cases = 0;
    for (const pre of prefixes) {
        for (const inf of infixes) {
            for (const suf of suffixes) {
                for (const tail of tails) {
                    const raw = `${pre}git${inf}stat${suf}${tail}`;
                    const normalized = (0, tool_safety_1.normalizeTerminalCommand)(raw);
                    strict_1.default.ok(normalized.startsWith('git status'), `expected normalized git status for ${JSON.stringify(raw)}`);
                    cases++;
                }
            }
        }
    }
    strict_1.default.equal(cases, 81);
});
