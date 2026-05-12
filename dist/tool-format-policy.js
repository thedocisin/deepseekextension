"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TOOL_FORMAT_FALLBACK_TEXT = void 0;
exports.isDsmlLikeContent = isDsmlLikeContent;
exports.shouldIssueToolFormatRepair = shouldIssueToolFormatRepair;
exports.TOOL_FORMAT_FALLBACK_TEXT = 'Tool call format was invalid after one repair attempt. Please retry with strict JSON tool_calls.';
function isDsmlLikeContent(content) {
    const text = String(content || '');
    return /<[｜|]{0,2}DSML[｜|]{0,2}/i.test(text) || /<\s*read_file\b/i.test(text) || /<\s*run_in_terminal\b/i.test(text);
}
function shouldIssueToolFormatRepair(content, issuedRepair) {
    if (!isDsmlLikeContent(content))
        return { repair: false };
    if (issuedRepair)
        return { repair: false, fallback: exports.TOOL_FORMAT_FALLBACK_TEXT };
    return { repair: true };
}
