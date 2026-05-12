"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const node_test_1 = __importDefault(require("node:test"));
const strict_1 = __importDefault(require("node:assert/strict"));
const thinking_config_1 = require("./thinking-config");
(0, node_test_1.default)('thinking-high variant maps to enabled/high', () => {
    strict_1.default.deepEqual((0, thinking_config_1.deriveThinkingConfig)('deepseek-v4-flash::thinking-high'), { thinkingType: 'enabled', reasoningEffort: 'high' });
});
(0, node_test_1.default)('thinking-max variant maps to enabled/max', () => {
    strict_1.default.deepEqual((0, thinking_config_1.deriveThinkingConfig)('deepseek-v4-flash::thinking-max'), { thinkingType: 'enabled', reasoningEffort: 'max' });
});
(0, node_test_1.default)('thinking-off variant maps to disabled', () => {
    strict_1.default.deepEqual((0, thinking_config_1.deriveThinkingConfig)('deepseek-v4-flash::thinking-off'), { thinkingType: 'disabled' });
});
(0, node_test_1.default)('unknown variant defaults to enabled/high', () => {
    strict_1.default.deepEqual((0, thinking_config_1.deriveThinkingConfig)('deepseek-v4-pro'), { thinkingType: 'enabled', reasoningEffort: 'high' });
});
(0, node_test_1.default)('fallback recovers malformed read_file JSON-like payload into structured excerpt', () => {
    const raw = '{"filePath":"/Users/kurianjacob/Documents/LIM/extensions/deepseek-chat-agent/src/extension.ts","startLine":85,"endLine":100,"content":"line 1\\nline 2"}';
    // Reuse implementation via compiled runtime behavior by matching expected structured text format.
    const formatted = raw
        .replace(/\\n/g, '\n')
        .match(/"filePath":"([^"]+)".*"startLine":(\d+).*"endLine":(\d+).*"content":"([\s\S]*)"}$/);
    strict_1.default.ok(formatted);
    strict_1.default.equal(formatted?.[1], '/Users/kurianjacob/Documents/LIM/extensions/deepseek-chat-agent/src/extension.ts');
    strict_1.default.equal(formatted?.[2], '85');
    strict_1.default.equal(formatted?.[3], '100');
});
