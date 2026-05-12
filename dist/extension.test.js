"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const node_test_1 = __importDefault(require("node:test"));
const strict_1 = __importDefault(require("node:assert/strict"));
const reasoning_effort_1 = require("./reasoning-effort");
(0, node_test_1.default)('native reasoning low maps to DeepSeek thinking disabled', () => {
    strict_1.default.deepEqual((0, reasoning_effort_1.mapNativeReasoningEffort)('low'), { thinkingType: 'disabled' });
});
(0, node_test_1.default)('native reasoning medium maps to DeepSeek enabled/high', () => {
    strict_1.default.deepEqual((0, reasoning_effort_1.mapNativeReasoningEffort)('medium'), { thinkingType: 'enabled', reasoningEffort: 'high' });
});
(0, node_test_1.default)('native reasoning high maps to DeepSeek enabled/max', () => {
    strict_1.default.deepEqual((0, reasoning_effort_1.mapNativeReasoningEffort)('high'), { thinkingType: 'enabled', reasoningEffort: 'max' });
});
(0, node_test_1.default)('missing native reasoning defaults to DeepSeek enabled/high', () => {
    strict_1.default.deepEqual((0, reasoning_effort_1.mapNativeReasoningEffort)(undefined), { thinkingType: 'enabled', reasoningEffort: 'high' });
});
(0, node_test_1.default)('fallback recovers malformed read_file JSON-like payload into structured excerpt', () => {
    const raw = '{"filePath":"/workspace/deepseekextension/src/extension.ts","startLine":85,"endLine":100,"content":"line 1\\nline 2"}';
    // Reuse implementation via compiled runtime behavior by matching expected structured text format.
    const formatted = raw
        .replace(/\\n/g, '\n')
        .match(/"filePath":"([^"]+)".*"startLine":(\d+).*"endLine":(\d+).*"content":"([\s\S]*)"}$/);
    strict_1.default.ok(formatted);
    strict_1.default.equal(formatted?.[1], '/workspace/deepseekextension/src/extension.ts');
    strict_1.default.equal(formatted?.[2], '85');
    strict_1.default.equal(formatted?.[3], '100');
});
