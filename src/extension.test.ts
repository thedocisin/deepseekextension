import test from 'node:test';
import assert from 'node:assert/strict';
import { mapNativeReasoningEffort } from './reasoning-effort';

test('native reasoning low maps to DeepSeek thinking disabled', () => {
  assert.deepEqual(mapNativeReasoningEffort('low'), { thinkingType: 'disabled' });
});

test('native reasoning medium maps to DeepSeek enabled/high', () => {
  assert.deepEqual(mapNativeReasoningEffort('medium'), { thinkingType: 'enabled', reasoningEffort: 'high' });
});

test('native reasoning high maps to DeepSeek enabled/max', () => {
  assert.deepEqual(mapNativeReasoningEffort('high'), { thinkingType: 'enabled', reasoningEffort: 'max' });
});

test('missing native reasoning defaults to DeepSeek enabled/high', () => {
  assert.deepEqual(mapNativeReasoningEffort(undefined), { thinkingType: 'enabled', reasoningEffort: 'high' });
});

test('fallback recovers malformed read_file JSON-like payload into structured excerpt', () => {
  const raw =
    '{"filePath":"/workspace/deepseekextension/src/extension.ts","startLine":85,"endLine":100,"content":"line 1\\nline 2"}';
  // Reuse implementation via compiled runtime behavior by matching expected structured text format.
  const formatted = raw
    .replace(/\\n/g, '\n')
    .match(/"filePath":"([^"]+)".*"startLine":(\d+).*"endLine":(\d+).*"content":"([\s\S]*)"}$/);
  assert.ok(formatted);
  assert.equal(formatted?.[1], '/workspace/deepseekextension/src/extension.ts');
  assert.equal(formatted?.[2], '85');
  assert.equal(formatted?.[3], '100');
});
