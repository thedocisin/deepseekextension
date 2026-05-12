"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const node_test_1 = __importDefault(require("node:test"));
const strict_1 = __importDefault(require("node:assert/strict"));
const chat_loop_1 = require("./chat-loop");
function tc(name, args) {
    return { id: `${name}-${args}`, type: 'function', function: { name, arguments: args } };
}
(0, node_test_1.default)('toolCallSignature is deterministic and stable', () => {
    const calls = [tc('read_file', '{"filePath":"/a"}'), tc('run_in_terminal', '{"command":"git status"}')];
    strict_1.default.equal((0, chat_loop_1.toolCallSignature)(calls), 'read_file:{"filePath":"/a"}||run_in_terminal:{"command":"git status"}');
});
(0, node_test_1.default)('stops on repeated identical tool signature (storm)', () => {
    let state = (0, chat_loop_1.initialLoopState)();
    const calls = [tc('run_in_terminal', '{"command":"git status"}')];
    for (let i = 0; i < 3; i++) {
        const d = (0, chat_loop_1.evaluateLoopProgress)(state, { hadToolCalls: true, hadFinalText: false, toolCalls: calls });
        strict_1.default.equal(d.stop, false);
        state = d.next;
    }
    const d4 = (0, chat_loop_1.evaluateLoopProgress)(state, { hadToolCalls: true, hadFinalText: false, toolCalls: calls });
    strict_1.default.equal(d4.stop, true);
    strict_1.default.equal(d4.reason, 'tool_storm');
});
(0, node_test_1.default)('stops on no-progress even if signatures vary', () => {
    let state = (0, chat_loop_1.initialLoopState)();
    const seq = [
        [tc('read_file', '{"filePath":"/a"}')],
        [tc('read_file', '{"filePath":"/b"}')],
        [tc('read_file', '{"filePath":"/c"}')]
    ];
    const limits = { noProgressLimit: 3, sameToolSignatureLimit: 4 };
    const d1 = (0, chat_loop_1.evaluateLoopProgress)(state, { hadToolCalls: true, hadFinalText: false, toolCalls: seq[0] }, limits);
    strict_1.default.equal(d1.stop, false);
    state = d1.next;
    const d2 = (0, chat_loop_1.evaluateLoopProgress)(state, { hadToolCalls: true, hadFinalText: false, toolCalls: seq[1] }, limits);
    strict_1.default.equal(d2.stop, false);
    state = d2.next;
    const d3 = (0, chat_loop_1.evaluateLoopProgress)(state, { hadToolCalls: true, hadFinalText: false, toolCalls: seq[2] }, limits);
    strict_1.default.equal(d3.stop, true);
    strict_1.default.equal(d3.reason, 'no_progress');
});
(0, node_test_1.default)('default limits do not prematurely stop short review-like exploration', () => {
    let state = (0, chat_loop_1.initialLoopState)();
    const seq = [
        [tc('read_file', '{"filePath":"/a","startLine":1,"endLine":120}')],
        [tc('run_in_terminal', '{"command":"pwd","args":[]}')],
        [tc('read_file', '{"filePath":"/a","startLine":121,"endLine":240}')],
        [tc('run_in_terminal', '{"command":"pwd","args":[]}')],
        [tc('read_file', '{"filePath":"/b","startLine":1,"endLine":120}')]
    ];
    for (const calls of seq) {
        const d = (0, chat_loop_1.evaluateLoopProgress)(state, { hadToolCalls: true, hadFinalText: false, toolCalls: calls });
        strict_1.default.equal(d.stop, false);
        state = d.next;
    }
});
(0, node_test_1.default)('resets state on final text', () => {
    let state = (0, chat_loop_1.initialLoopState)();
    state = (0, chat_loop_1.evaluateLoopProgress)(state, {
        hadToolCalls: true,
        hadFinalText: false,
        toolCalls: [tc('read_file', '{"filePath":"/x"}')]
    }).next;
    const reset = (0, chat_loop_1.evaluateLoopProgress)(state, { hadToolCalls: false, hadFinalText: true, toolCalls: [] });
    strict_1.default.equal(reset.stop, false);
    strict_1.default.equal(reset.next.consecutiveNoProgress, 0);
    strict_1.default.equal(reset.next.consecutiveSameToolSignature, 0);
    strict_1.default.equal(reset.next.consecutiveSameResultSize, 0);
    strict_1.default.equal(reset.next.lastToolSignature, '');
    strict_1.default.equal(reset.next.lastResultSize, -1);
});
(0, node_test_1.default)('material tool result size change resets no-progress counter', () => {
    let state = (0, chat_loop_1.initialLoopState)();
    const calls = [tc('read_file', '{"filePath":"/a"}')];
    const d1 = (0, chat_loop_1.evaluateLoopProgress)(state, {
        hadToolCalls: true,
        hadFinalText: false,
        toolCalls: calls,
        resultSize: 100
    });
    state = d1.next;
    strict_1.default.equal(state.consecutiveNoProgress, 1);
    const d2 = (0, chat_loop_1.evaluateLoopProgress)(state, {
        hadToolCalls: true,
        hadFinalText: false,
        toolCalls: calls,
        resultSize: 220
    });
    strict_1.default.equal(d2.stop, false);
    strict_1.default.equal(d2.next.consecutiveNoProgress, 0);
});
(0, node_test_1.default)('exhaustive matrix over signatures and limits is deterministic', () => {
    const signatures = [
        [tc('read_file', '{"filePath":"/a"}')],
        [tc('read_file', '{"filePath":"/b"}')],
        [tc('run_in_terminal', '{"command":"pwd"}')]
    ];
    const noProgressLimits = [2, 3, 4];
    const sameSigLimits = [2, 3, 4];
    let cases = 0;
    for (const npl of noProgressLimits) {
        for (const ssl of sameSigLimits) {
            for (let a = 0; a < signatures.length; a++) {
                for (let b = 0; b < signatures.length; b++) {
                    for (let c = 0; c < signatures.length; c++) {
                        let state = (0, chat_loop_1.initialLoopState)();
                        const s = [signatures[a], signatures[b], signatures[c]];
                        let stopped = false;
                        let reason = '';
                        for (let i = 0; i < s.length; i++) {
                            const d = (0, chat_loop_1.evaluateLoopProgress)(state, { hadToolCalls: true, hadFinalText: false, toolCalls: s[i] }, { noProgressLimit: npl, sameToolSignatureLimit: ssl });
                            state = d.next;
                            if (d.stop) {
                                stopped = true;
                                reason = String(d.reason || '');
                                break;
                            }
                        }
                        if (stopped) {
                            strict_1.default.ok(reason === 'tool_storm' || reason === 'no_progress');
                        }
                        cases++;
                    }
                }
            }
        }
    }
    // 3 limits * 3 limits * 3^3 sequences = 243 deterministic cases
    strict_1.default.equal(cases, 243);
});
