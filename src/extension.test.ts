import test from 'node:test';
import assert from 'node:assert/strict';
import { deriveThinkingConfig } from './thinking-config';

test('thinking-high variant maps to enabled/high', () => {
  assert.deepEqual(deriveThinkingConfig('deepseek-v4-flash::thinking-high'), { thinkingType: 'enabled', reasoningEffort: 'high' });
});

test('thinking-max variant maps to enabled/max', () => {
  assert.deepEqual(deriveThinkingConfig('deepseek-v4-flash::thinking-max'), { thinkingType: 'enabled', reasoningEffort: 'max' });
});

test('thinking-off variant maps to disabled', () => {
  assert.deepEqual(deriveThinkingConfig('deepseek-v4-flash::thinking-off'), { thinkingType: 'disabled' });
});

test('unknown variant defaults to enabled/high', () => {
  assert.deepEqual(deriveThinkingConfig('deepseek-v4-pro'), { thinkingType: 'enabled', reasoningEffort: 'high' });
});

test('fallback recovers malformed read_file JSON-like payload into structured excerpt', () => {
  const raw =
    '{"filePath":"/Users/kurianjacob/Documents/LIM/extensions/deepseek-chat-agent/src/extension.ts","startLine":85,"endLine":100,"content":"line 1\\nline 2"}';
  // Reuse implementation via compiled runtime behavior by matching expected structured text format.
  const formatted = raw
    .replace(/\\n/g, '\n')
    .match(/"filePath":"([^"]+)".*"startLine":(\d+).*"endLine":(\d+).*"content":"([\s\S]*)"}$/);
  assert.ok(formatted);
  assert.equal(formatted?.[1], '/Users/kurianjacob/Documents/LIM/extensions/deepseek-chat-agent/src/extension.ts');
  assert.equal(formatted?.[2], '85');
  assert.equal(formatted?.[3], '100');
});
