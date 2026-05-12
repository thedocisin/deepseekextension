"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const node_test_1 = __importDefault(require("node:test"));
const strict_1 = __importDefault(require("node:assert/strict"));
const tool_parser_1 = require("./tool-parser");
(0, node_test_1.default)('parses JSON tool arguments', () => {
    const args = (0, tool_parser_1.parseToolCallArguments)('{"filePath":"/tmp/a.ts","startLine":2,"endLine":8}');
    strict_1.default.equal(args.filePath, '/tmp/a.ts');
    strict_1.default.equal(args.startLine, 2);
    strict_1.default.equal(args.endLine, 8);
});
(0, node_test_1.default)('rejects non-json tool markup', () => {
    strict_1.default.throws(() => (0, tool_parser_1.parseToolCallArguments)('<read_file><filePath>/tmp/a.ts</filePath></read_file>'));
});
(0, node_test_1.default)('ignores non-numeric line values', () => {
    const args = (0, tool_parser_1.parseToolCallArguments)('{"filePath":"/tmp/a.ts","startLine":"2","endLine":"8"}');
    strict_1.default.equal(args.filePath, '/tmp/a.ts');
    strict_1.default.equal(args.startLine, undefined);
    strict_1.default.equal(args.endLine, undefined);
});
