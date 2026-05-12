import test from 'node:test';
import assert from 'node:assert/strict';
import { firstToken, isAllowedTerminalCommand, normalizeTerminalCommand } from './tool-safety';

test('normalizes git stat typo to git status', () => {
  assert.equal(normalizeTerminalCommand('git stat'), 'git status');
  assert.equal(normalizeTerminalCommand('  git   stat   '), 'git status');
});

test('extracts first token deterministically', () => {
  assert.equal(firstToken('git status -sb'), 'git');
  assert.equal(firstToken('   npm test   '), 'npm');
  assert.equal(firstToken(''), '');
});

test('allows only safe commands from explicit allowlist', () => {
  const allow = ['git', 'npm', 'node', 'ls'];
  assert.equal(isAllowedTerminalCommand('git', allow), true);
  assert.equal(isAllowedTerminalCommand('npm', allow), true);
  assert.equal(isAllowedTerminalCommand('python', allow), false);
  assert.equal(isAllowedTerminalCommand('gitx', allow), false);
});

test('rejects multi-token command input', () => {
  const allow = ['git', 'npm', 'node', 'ls'];
  assert.equal(isAllowedTerminalCommand('git status', allow), false);
});

test('rejects empty commands', () => {
  assert.equal(isAllowedTerminalCommand(''), false);
  assert.equal(isAllowedTerminalCommand('   '), false);
});

test('exhaustive matrix: exact-command allowlist policy', () => {
  const allowed = ['git', 'npm', 'node', 'ls', 'cat', 'echo', 'pwd', 'date'];
  const disallowed = ['python', 'bash', 'sh', 'curl', 'wget', 'perl', 'ruby', 'gitx'];
  const invalidSuffixes = [' status', '\tstatus', ' --version', ' -la', ';whoami', ' && whoami'];

  let cases = 0;
  for (const base of allowed) {
    assert.equal(isAllowedTerminalCommand(base, allowed), true, `expected allow for ${JSON.stringify(base)}`);
    cases++;
    for (const suffix of invalidSuffixes) {
      const cmd = `${base}${suffix}`.trim();
      assert.equal(isAllowedTerminalCommand(cmd, allowed), false, `expected deny for ${JSON.stringify(cmd)}`);
      cases++;
    }
  }

  for (const base of disallowed) {
    assert.equal(isAllowedTerminalCommand(base, allowed), false, `expected deny for ${JSON.stringify(base)}`);
    cases++;
    for (const suffix of invalidSuffixes) {
      const cmd = `${base}${suffix}`.trim();
      assert.equal(isAllowedTerminalCommand(cmd, allowed), false, `expected deny for ${JSON.stringify(cmd)}`);
      cases++;
    }
  }

  // 8*(1+6) + 8*(1+6) = 112 deterministic combinations
  assert.equal(cases, 112);
});

test('exhaustive git stat normalization matrix', () => {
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
          const normalized = normalizeTerminalCommand(raw);
          assert.ok(normalized.startsWith('git status'), `expected normalized git status for ${JSON.stringify(raw)}`);
          cases++;
        }
      }
    }
  }
  assert.equal(cases, 81);
});
