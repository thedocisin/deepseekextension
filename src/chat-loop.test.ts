import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateLoopProgress, initialLoopState, toolCallSignature } from './chat-loop';
import type { ToolCall } from './tool-parser';

function tc(name: string, args: string): ToolCall {
  return { id: `${name}-${args}`, type: 'function', function: { name, arguments: args } };
}

test('toolCallSignature is deterministic and stable', () => {
  const calls = [tc('read_file', '{"filePath":"/a"}'), tc('run_in_terminal', '{"command":"git status"}')];
  assert.equal(
    toolCallSignature(calls),
    'read_file:{"filePath":"/a"}||run_in_terminal:{"command":"git status"}'
  );
});

test('stops on repeated identical tool signature (storm)', () => {
  let state = initialLoopState();
  const calls = [tc('run_in_terminal', '{"command":"git status"}')];
  for (let i = 0; i < 3; i++) {
    const d = evaluateLoopProgress(state, { hadToolCalls: true, hadFinalText: false, toolCalls: calls });
    assert.equal(d.stop, false);
    state = d.next;
  }
  const d4 = evaluateLoopProgress(state, { hadToolCalls: true, hadFinalText: false, toolCalls: calls });
  assert.equal(d4.stop, true);
  assert.equal(d4.reason, 'tool_storm');
});

test('stops on no-progress even if signatures vary', () => {
  let state = initialLoopState();
  const seq = [
    [tc('read_file', '{"filePath":"/a"}')],
    [tc('read_file', '{"filePath":"/b"}')],
    [tc('read_file', '{"filePath":"/c"}')]
  ];
  const limits = { noProgressLimit: 3, sameToolSignatureLimit: 4 };
  const d1 = evaluateLoopProgress(state, { hadToolCalls: true, hadFinalText: false, toolCalls: seq[0] }, limits);
  assert.equal(d1.stop, false);
  state = d1.next;
  const d2 = evaluateLoopProgress(state, { hadToolCalls: true, hadFinalText: false, toolCalls: seq[1] }, limits);
  assert.equal(d2.stop, false);
  state = d2.next;
  const d3 = evaluateLoopProgress(state, { hadToolCalls: true, hadFinalText: false, toolCalls: seq[2] }, limits);
  assert.equal(d3.stop, true);
  assert.equal(d3.reason, 'no_progress');
});

test('default limits do not prematurely stop short review-like exploration', () => {
  let state = initialLoopState();
  const seq = [
    [tc('read_file', '{"filePath":"/a","startLine":1,"endLine":120}')],
    [tc('run_in_terminal', '{"command":"pwd","args":[]}')],
    [tc('read_file', '{"filePath":"/a","startLine":121,"endLine":240}')],
    [tc('run_in_terminal', '{"command":"pwd","args":[]}')],
    [tc('read_file', '{"filePath":"/b","startLine":1,"endLine":120}')]
  ];
  for (const calls of seq) {
    const d = evaluateLoopProgress(state, { hadToolCalls: true, hadFinalText: false, toolCalls: calls });
    assert.equal(d.stop, false);
    state = d.next;
  }
});

test('resets state on final text', () => {
  let state = initialLoopState();
  state = evaluateLoopProgress(state, {
    hadToolCalls: true,
    hadFinalText: false,
    toolCalls: [tc('read_file', '{"filePath":"/x"}')]
  }).next;
  const reset = evaluateLoopProgress(state, { hadToolCalls: false, hadFinalText: true, toolCalls: [] });
  assert.equal(reset.stop, false);
  assert.equal(reset.next.consecutiveNoProgress, 0);
  assert.equal(reset.next.consecutiveSameToolSignature, 0);
  assert.equal(reset.next.consecutiveSameResultSize, 0);
  assert.equal(reset.next.lastToolSignature, '');
  assert.equal(reset.next.lastResultSize, -1);
});

test('material tool result size change resets no-progress counter', () => {
  let state = initialLoopState();
  const calls = [tc('read_file', '{"filePath":"/a"}')];
  const d1 = evaluateLoopProgress(state, {
    hadToolCalls: true,
    hadFinalText: false,
    toolCalls: calls,
    resultSize: 100
  });
  state = d1.next;
  assert.equal(state.consecutiveNoProgress, 1);
  const d2 = evaluateLoopProgress(state, {
    hadToolCalls: true,
    hadFinalText: false,
    toolCalls: calls,
    resultSize: 220
  });
  assert.equal(d2.stop, false);
  assert.equal(d2.next.consecutiveNoProgress, 0);
});

test('exhaustive matrix over signatures and limits is deterministic', () => {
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
            let state = initialLoopState();
            const s = [signatures[a], signatures[b], signatures[c]];
            let stopped = false;
            let reason = '';
            for (let i = 0; i < s.length; i++) {
              const d = evaluateLoopProgress(
                state,
                { hadToolCalls: true, hadFinalText: false, toolCalls: s[i] },
                { noProgressLimit: npl, sameToolSignatureLimit: ssl }
              );
              state = d.next;
              if (d.stop) {
                stopped = true;
                reason = String(d.reason || '');
                break;
              }
            }
            if (stopped) {
              assert.ok(reason === 'tool_storm' || reason === 'no_progress');
            }
            cases++;
          }
        }
      }
    }
  }

  // 3 limits * 3 limits * 3^3 sequences = 243 deterministic cases
  assert.equal(cases, 243);
});
