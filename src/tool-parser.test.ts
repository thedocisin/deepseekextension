import test from 'node:test';
import assert from 'node:assert/strict';
import { parseToolCallArguments } from './tool-parser';

test('parses JSON tool arguments', () => {
  const args = parseToolCallArguments('{"filePath":"/tmp/a.ts","startLine":2,"endLine":8}');
  assert.equal(args.filePath, '/tmp/a.ts');
  assert.equal(args.startLine, 2);
  assert.equal(args.endLine, 8);
});

test('rejects non-json tool markup', () => {
  assert.throws(() => parseToolCallArguments('<read_file><filePath>/tmp/a.ts</filePath></read_file>'));
});

test('ignores non-numeric line values', () => {
  const args = parseToolCallArguments('{"filePath":"/tmp/a.ts","startLine":"2","endLine":"8"}');
  assert.equal(args.filePath, '/tmp/a.ts');
  assert.equal(args.startLine, undefined);
  assert.equal(args.endLine, undefined);
});
