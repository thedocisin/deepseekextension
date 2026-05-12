"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.activate = activate;
exports.deactivate = deactivate;
const vscode = __importStar(require("vscode"));
const path = __importStar(require("path"));
const tool_parser_1 = require("./tool-parser");
const reasoning_effort_1 = require("./reasoning-effort");
const SECRET_KEY = 'deepseek.apiKey';
const LAST_PAYLOAD_KEY = 'deepseek.lastPayload';
const LAST_REASONING_KEY = 'deepseek.lastReasoningContent';
const TRANSCRIPT_KEY = 'deepseek.transcript.v1';
const V4_MODELS = new Set(['deepseek-v4-flash', 'deepseek-v4-pro']);
const DSML_WINDOW_CHARS = 24;
const DSML_OPEN = '<｜｜DSML｜｜';
const DSML_CLOSE = '</｜｜DSML｜｜>';
const MAX_TRANSCRIPT_TURNS = 10;
const THINKING_SUFFIX = '-thinking';
function cfg() {
    return vscode.workspace.getConfiguration('deepseekChat');
}
function selectedModelId() {
    return String(cfg().get('selectedModel') || '').trim();
}
function selectedReasoningEffort() {
    const value = String(cfg().get('reasoningEffort') || 'max').toLowerCase();
    return value === 'high' ? 'high' : 'max';
}
async function getApiKey(ctx) {
    return ctx.secrets.get(SECRET_KEY);
}
async function requireApiKey(ctx) {
    const key = await getApiKey(ctx);
    if (!key)
        throw new Error('DeepSeek API key not set. Run: DeepSeek: Set API Key');
    return key;
}
function baseUrl() {
    return String(cfg().get('baseUrl') || 'https://api.deepseek.com').replace(/\/$/, '');
}
async function fetchV4Models(ctx) {
    const key = await requireApiKey(ctx);
    const resp = await fetch(`${baseUrl()}/models`, { headers: { Authorization: `Bearer ${key}` } });
    if (!resp.ok)
        throw new Error(`Model list failed: ${resp.status}`);
    const payload = (await resp.json());
    const models = (Array.isArray(payload.data) ? payload.data : []).filter((m) => V4_MODELS.has(String(m.id || '')));
    const infos = [];
    for (const m of models) {
        infos.push({
            id: m.id,
            name: m.id,
            family: 'deepseek-v4',
            version: 'v4',
            maxInputTokens: 1_000_000,
            maxOutputTokens: 384_000,
            detail: 'non-thinking',
            tooltip: `${m.id} (non-thinking)`,
            capabilities: { toolCalling: true, reasoningEffort: true }
        });
        infos.push({
            id: `${m.id}${THINKING_SUFFIX}`,
            name: m.id,
            family: 'deepseek-v4',
            version: 'v4',
            maxInputTokens: 1_000_000,
            maxOutputTokens: 384_000,
            detail: 'thinking',
            tooltip: `${m.id} (thinking)`,
            capabilities: { toolCalling: true, reasoningEffort: true }
        });
    }
    return infos;
}
function fallbackV4Models() {
    const base = ['deepseek-v4-flash', 'deepseek-v4-pro'];
    const infos = [];
    for (const m of base) {
        infos.push({
            id: m,
            name: m,
            family: 'deepseek-v4',
            version: 'v4',
            maxInputTokens: 1_000_000,
            maxOutputTokens: 384_000,
            detail: 'non-thinking',
            tooltip: `${m} (non-thinking)`,
            capabilities: { toolCalling: true, reasoningEffort: true }
        });
        infos.push({
            id: `${m}${THINKING_SUFFIX}`,
            name: m,
            family: 'deepseek-v4',
            version: 'v4',
            maxInputTokens: 1_000_000,
            maxOutputTokens: 384_000,
            detail: 'thinking',
            tooltip: `${m} (thinking)`,
            capabilities: { toolCalling: true, reasoningEffort: true }
        });
    }
    return infos;
}
function transcriptSessionKey(modelId) {
    const root = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath || 'global';
    return `${root}::${modelId}`;
}
function ensureSystemPrefix(transcript, modelId) {
    if (transcript.length > 0 && transcript[0].role === 'system')
        return transcript;
    const system = {
        role: 'system',
        content: 'You are DeepSeek. Use only JSON tool_calls for tool invocation. Do not emit DSML tags.'
    };
    return [system, ...transcript];
}
function pruneTranscript(transcript) {
    const system = transcript[0]?.role === 'system' ? transcript[0] : undefined;
    let rest = system ? transcript.slice(1) : transcript.slice();
    if (rest.length <= MAX_TRANSCRIPT_TURNS)
        return transcript;
    rest = rest.slice(-MAX_TRANSCRIPT_TURNS);
    // Keep causal ordering valid: never start with a dangling tool turn.
    while (rest.length > 0 && rest[0].role === 'tool') {
        rest.shift();
    }
    return system ? [system, ...rest] : rest;
}
function toRequestMessages(transcript) {
    const pruned = pruneTranscript(transcript);
    return pruned.map((turn, turnIdx) => {
        let content = typeof turn.content === 'string' ? turn.content : JSON.stringify(turn.content || '');
        content = content.trim();
        if (turnIdx > 0) {
            content = content
                .replace(/<(instructions|workspace_info|editFileInstructions)>[\s\S]*?<\/\1>/gi, '<$1>[Canned]</$1>')
                .replace(/<conversation-summary>[\s\S]*?<\/conversation-summary>/gi, '');
        }
        if (content.length > 50000) {
            content = content.slice(0, 25000) + '\n[Truncated]\n' + content.slice(-25000);
        }
        const msg = {
            role: turn.role,
            content
        };
        if (turn.role === 'assistant') {
            // MANDATORY V4 HANDSHAKE: round-trip reasoning on assistant history turns.
            msg.reasoning_content = turn.reasoning_content || '';
            if (turn.tool_calls && turn.tool_calls.length > 0) {
                msg.tool_calls = turn.tool_calls.map((tc, i) => {
                    const callId = tc.id || tc.tool_call_id || (tc.function && tc.function.id) || `call_${turnIdx}_${i}`;
                    const funcName = tc.name || (tc.function && tc.function.name);
                    if (!funcName)
                        console.warn(`Missing function name at turn ${turnIdx}, index ${i}`);
                    return {
                        id: String(callId),
                        type: 'function',
                        function: {
                            name: String(funcName || 'unknown_tool'),
                            arguments: typeof tc.arguments === 'string'
                                ? tc.arguments
                                : JSON.stringify(tc.arguments || (tc.function && tc.function.arguments) || {})
                        }
                    };
                });
            }
        }
        else if (turn.role === 'tool') {
            msg.tool_call_id = String(turn.tool_call_id || turn.id || '');
        }
        return msg;
    });
}
function buildToolsSchema() {
    return [
        {
            type: 'function',
            function: {
                name: 'read_file',
                description: 'Read a local workspace file by absolute path with optional line range.',
                strict: true,
                parameters: {
                    type: 'object',
                    additionalProperties: false,
                    properties: { filePath: { type: 'string' }, startLine: { type: 'number' }, endLine: { type: 'number' } },
                    required: ['filePath', 'startLine', 'endLine']
                }
            }
        },
        {
            type: 'function',
            function: {
                name: 'read_git_state',
                description: 'Read repository state using VS Code Git extension APIs.',
                strict: true,
                parameters: {
                    type: 'object',
                    additionalProperties: false,
                    properties: { includeDiffSummary: { type: 'boolean' } },
                    required: ['includeDiffSummary']
                }
            }
        },
        {
            type: 'function',
            function: {
                name: 'list_tasks',
                description: 'List available VS Code tasks and task metadata.',
                strict: true,
                parameters: {
                    type: 'object',
                    additionalProperties: false,
                    properties: {},
                    required: []
                }
            }
        }
    ];
}
function isPlanBiasedRequest(messages) {
    const text = messages
        .flatMap((m) => m.content.map((p) => (typeof p?.value === 'string' ? p.value : typeof p?.text === 'string' ? p.text : '')))
        .join('\n')
        .toLowerCase();
    return /\bplan\b|\bplanning\b|\bstep-by-step\b|\bexecution plan\b/.test(text);
}
function extractSubAgentSuggestion(text) {
    const m = String(text || '').match(/\b(Researcher|Reviewer|Builder|CI|Deploy)\b/i);
    return m ? m[1] : '';
}
async function persistPlanMemory(ctx, text) {
    const content = String(text || '').trim();
    if (!/\bplan\b|\bsteps?\b|\bmilestone\b/i.test(content))
        return;
    const root = vscode.workspace.workspaceFolders?.[0]?.uri;
    const target = root
        ? vscode.Uri.joinPath(root, '.memories', 'session', 'plan.md')
        : vscode.Uri.joinPath(ctx.globalStorageUri, 'memories', 'session', 'plan.md');
    await vscode.workspace.fs.createDirectory(vscode.Uri.joinPath(target, '..'));
    await vscode.workspace.fs.writeFile(target, Buffer.from(`# Plan Snapshot\n\n${content}\n`, 'utf8'));
}
function sanitizeFinalText(text) {
    return String(text || '').trim();
}
async function executeToolCall(call, toolInvocationToken) {
    const callId = call.id || call.tool_call_id || '';
    try {
        let input;
        try {
            input = call.function.name === 'read_file'
                ? (0, tool_parser_1.parseToolCallArguments)(call.function.arguments)
                : JSON.parse(call.function.arguments || '{}');
        }
        catch {
            input = { rawArguments: call.function.arguments };
        }
        const invokeOptions = { toolInvocationToken: toolInvocationToken, input };
        const result = await vscode.lm.invokeTool(call.function.name, invokeOptions);
        const text = result.content.map((part) => (part instanceof vscode.LanguageModelTextPart ? part.value : JSON.stringify(part))).join('\n');
        return { content: text || '{"ok": true}', id: callId };
    }
    catch (e) {
        return { content: JSON.stringify({ error: String(e?.message || e) }), id: callId };
    }
}
function isPathInsideWorkspace(fp) {
    const roots = vscode.workspace.workspaceFolders?.map((f) => f.uri.fsPath) || [];
    if (!path.isAbsolute(fp) || roots.length === 0)
        return false;
    const normalized = path.resolve(fp);
    return roots.some((root) => {
        const nroot = path.resolve(root);
        return normalized === nroot || normalized.startsWith(`${nroot}${path.sep}`);
    });
}
async function readGitState(includeDiffSummary) {
    const gitExt = vscode.extensions.getExtension('vscode.git')?.exports;
    const api = gitExt?.getAPI?.(1);
    const repo = api?.repositories?.[0];
    if (!repo)
        return { error: 'git_repository_not_found' };
    const branch = repo.state.HEAD?.name || '';
    const changes = repo.state.workingTreeChanges.map((c) => c.uri?.fsPath).filter(Boolean);
    const staged = repo.state.indexChanges.map((c) => c.uri?.fsPath).filter(Boolean);
    return {
        branch,
        stagedCount: staged.length,
        workingTreeCount: changes.length,
        stagedFiles: staged,
        workingTreeFiles: changes,
        diffSummaryIncluded: includeDiffSummary
    };
}
async function listTaskMetadata() {
    const tasks = await vscode.tasks.fetchTasks();
    return {
        total: tasks.length,
        tasks: tasks.map((t) => ({
            name: t.name,
            source: t.source,
            scope: typeof t.scope === 'number' ? String(t.scope) : 'workspace'
        }))
    };
}
async function readDeepSeekStream(url, body, apiKey, progress, trace, signal) {
    const streamBody = { ...body, stream: true };
    const resp = await fetch(url, {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
            'Deepseek-Cache-Control': 'true'
        },
        body: JSON.stringify(streamBody),
        signal
    });
    if (!resp.ok || !resp.body) {
        const raw = await resp.text();
        throw new Error(`DeepSeek stream error ${resp.status}: ${raw}`);
    }
    const reader = resp.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';
    let windowBuf = '';
    let inDsml = false;
    let dsmlBuf = '';
    let content = '';
    let reasoningContent = '';
    let reasoningStarted = false;
    let rawEndedWithPartialTag = false;
    let toolCalls = [];
    while (true) {
        const { done, value } = await reader.read();
        if (done)
            break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith('data:'))
                continue;
            const payload = trimmed.slice(5).trim();
            if (payload === '[DONE]')
                continue;
            let obj;
            try {
                obj = JSON.parse(payload);
            }
            catch {
                continue;
            }
            const delta = obj?.choices?.[0]?.delta || {};
            if (typeof delta.reasoning_content === 'string') {
                reasoningContent += delta.reasoning_content;
                trace.append(delta.reasoning_content);
                if (!reasoningStarted) {
                    progress.report({ message: 'Thinking...' });
                    reasoningStarted = true;
                }
            }
            if (Array.isArray(delta.tool_calls)) {
                toolCalls = delta.tool_calls;
            }
            const chunk = String(delta.content || '');
            if (!chunk)
                continue;
            windowBuf = (windowBuf + chunk).slice(-DSML_WINDOW_CHARS);
            if (!inDsml && (windowBuf.includes(DSML_OPEN) || /<\s*DSML\b/.test(windowBuf))) {
                inDsml = true;
                dsmlBuf = '';
                progress.report(new vscode.LanguageModelTextPart('DeepSeek is preparing an edit...'));
            }
            if (inDsml) {
                dsmlBuf += chunk;
                if (chunk.includes(DSML_CLOSE))
                    inDsml = false;
                continue;
            }
            content += chunk;
            progress.report(new vscode.LanguageModelTextPart(chunk));
        }
    }
    if (inDsml || /<｜｜DSML｜｜[^>]*$/.test(content)) {
        rawEndedWithPartialTag = true;
        trace.appendLine('\n[trace] partial DSML tag discarded at stream end');
    }
    return { content, reasoningContent, toolCalls, rawEndedWithPartialTag };
}
async function setApiKeyCommand(ctx) {
    const value = await vscode.window.showInputBox({ prompt: 'Enter DeepSeek API Key', password: true, ignoreFocusOut: true });
    if (!value)
        return;
    await ctx.secrets.store(SECRET_KEY, value.trim());
    vscode.window.showInformationMessage('DeepSeek API key saved in VS Code Secret Storage.');
}
async function selectModelCommand(ctx) {
    const models = await fetchV4Models(ctx);
    const pick = await vscode.window.showQuickPick(models.map((m) => ({ label: m.id, description: m.detail })), { title: 'Select DeepSeek v4 model' });
    if (!pick)
        return;
    await cfg().update('selectedModel', pick.label, vscode.ConfigurationTarget.Workspace);
    vscode.window.showInformationMessage(`DeepSeek model set to ${pick.label}`);
}
async function showLastPayloadCommand(ctx) {
    const raw = ctx.globalState.get(LAST_PAYLOAD_KEY);
    if (!raw) {
        vscode.window.showInformationMessage('No DeepSeek payload captured yet.');
        return;
    }
    const doc = await vscode.workspace.openTextDocument({ content: raw, language: 'json' });
    await vscode.window.showTextDocument(doc, { preview: true });
}
async function setReasoningEffortCommand() {
    const pick = await vscode.window.showQuickPick([
        { label: 'High', value: 'high', description: 'Faster thinking depth' },
        { label: 'Max', value: 'max', description: 'Deepest thinking depth' }
    ], { title: 'DeepSeek: Set Thinking Level' });
    if (!pick)
        return;
    await cfg().update('reasoningEffort', pick.value, vscode.ConfigurationTarget.Workspace);
    vscode.window.showInformationMessage(`DeepSeek thinking level set to ${pick.label}.`);
}
function activate(ctx) {
    const trace = vscode.window.createOutputChannel('DeepSeek Trace');
    ctx.subscriptions.push(trace);
    ctx.subscriptions.push(vscode.lm.registerTool('read_file', {
        async prepareInvocation() {
            return {
                invocationMessage: 'Reading workspace file',
                confirmationMessages: {
                    title: 'Allow file read?',
                    message: 'Reads file content from your workspace and returns it to the chat model.'
                }
            };
        },
        async invoke(options) {
            const args = options.input;
            const fp = String(args.filePath || '').trim();
            if (!fp)
                return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(JSON.stringify({ error: 'missing_file_path' }))]);
            if (!isPathInsideWorkspace(fp)) {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(JSON.stringify({ error: 'path_outside_workspace', filePath: fp }))
                ]);
            }
            const uri = vscode.Uri.file(fp);
            const bytes = await vscode.workspace.fs.readFile(uri);
            const text = Buffer.from(bytes).toString('utf8');
            const lines = text.split('\n');
            const s = Math.max(1, Math.floor(Number(args.startLine || 1)));
            const e = Math.max(s, Math.floor(Number(args.endLine || Math.min(lines.length, s + 199))));
            const slice = lines.slice(s - 1, e).join('\n');
            return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(JSON.stringify({ filePath: fp, startLine: s, endLine: e, content: slice }))]);
        }
    }));
    ctx.subscriptions.push(vscode.lm.registerTool('read_git_state', {
        async prepareInvocation(options) {
            const input = options.input;
            return {
                invocationMessage: 'Reading Git repository state',
                confirmationMessages: {
                    title: 'Allow Git state read?',
                    message: input?.includeDiffSummary ? 'Reads branch and file change metadata from Git extension.' : 'Reads branch and change counts from Git extension.'
                }
            };
        },
        async invoke(options) {
            const input = options.input;
            const result = await readGitState(Boolean(input?.includeDiffSummary));
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(JSON.stringify(result))
            ]);
        }
    }));
    ctx.subscriptions.push(vscode.lm.registerTool('list_tasks', {
        async prepareInvocation() {
            return {
                invocationMessage: 'Listing VS Code tasks',
                confirmationMessages: {
                    title: 'Allow task metadata read?',
                    message: 'Reads task names and sources from your VS Code workspace.'
                }
            };
        },
        async invoke() {
            const result = await listTaskMetadata();
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(JSON.stringify(result))
            ]);
        }
    }));
    ctx.subscriptions.push(vscode.commands.registerCommand('deepseek.setApiKey', () => setApiKeyCommand(ctx)));
    ctx.subscriptions.push(vscode.commands.registerCommand('deepseek.selectModel', () => selectModelCommand(ctx)));
    ctx.subscriptions.push(vscode.commands.registerCommand('deepseek.setReasoningEffort', () => setReasoningEffortCommand()));
    ctx.subscriptions.push(vscode.commands.registerCommand('deepseek.showLastPayload', () => showLastPayloadCommand(ctx)));
    ctx.subscriptions.push(vscode.commands.registerCommand('deepseek.openChat', async () => vscode.commands.executeCommand('workbench.action.chat.open')));
    ctx.subscriptions.push(vscode.commands.registerCommand('deepseek.switchContext', async (target) => {
        await vscode.commands.executeCommand('workbench.action.chat.open');
        if (target)
            void vscode.window.showInformationMessage(`Context switch requested: ${target}`);
    }));
    const provider = {
        async provideLanguageModelChatInformation(options) {
            if (options?.silent)
                return fallbackV4Models();
            try {
                return await fetchV4Models(ctx);
            }
            catch {
                return fallbackV4Models();
            }
        },
        async provideLanguageModelChatResponse(model, messages, options, progress, token) {
            const modelId = String(model.id || '').trim();
            if (!modelId.startsWith('deepseek-v4-'))
                throw new Error(`Provider drift detected: expected DeepSeek v4 model, got '${modelId || '(empty)'}'`);
            const apiKey = await requireApiKey(ctx);
            const isThinkingVariant = modelId.endsWith(THINKING_SUFFIX);
            const baseModelFromPicker = isThinkingVariant ? modelId.slice(0, -THINKING_SUFFIX.length) : modelId;
            const baseModelFromSetting = selectedModelId();
            const baseModel = baseModelFromPicker || baseModelFromSetting || 'deepseek-v4-flash';
            const extendedOptions = options;
            const nativeReasoningEffort = extendedOptions.reasoningEffort;
            const mappedNative = (0, reasoning_effort_1.mapNativeReasoningEffort)(nativeReasoningEffort);
            const configuredThinkingEffort = selectedReasoningEffort();
            const effectiveThinkingType = isThinkingVariant
                ? 'enabled'
                : (nativeReasoningEffort ? mappedNative.thinkingType : 'disabled');
            const effectiveReasoningEffort = isThinkingVariant
                ? configuredThinkingEffort
                : mappedNative.reasoningEffort;
            const abortController = new AbortController();
            const cancelSub = token.onCancellationRequested(() => abortController.abort());
            const sessionKey = transcriptSessionKey(modelId);
            const all = (ctx.workspaceState.get(TRANSCRIPT_KEY) || {});
            let transcript = Array.isArray(all[sessionKey]) ? all[sessionKey] : [];
            transcript = ensureSystemPrefix(transcript, modelId);
            const userText = messages
                .flatMap((m) => m.content.map((p) => (typeof p?.value === 'string' ? p.value : typeof p?.text === 'string' ? p.text : '')))
                .join('\n')
                .trim();
            if (userText)
                transcript.push({ role: 'user', content: userText });
            transcript = pruneTranscript(transcript);
            const body = { model: baseModel, messages: toRequestMessages(transcript), thinking: { type: effectiveThinkingType }, stream: false, tools: buildToolsSchema(), tool_choice: 'auto' };
            if (effectiveThinkingType === 'enabled' && effectiveReasoningEffort)
                body.reasoning_effort = effectiveReasoningEffort;
            try {
                let finalText = '';
                body.messages = toRequestMessages(transcript);
                await ctx.globalState.update(LAST_PAYLOAD_KEY, JSON.stringify(body, null, 2));
                const first = await readDeepSeekStream(`${baseUrl()}/chat/completions`, body, apiKey, progress, trace, abortController.signal);
                const explicitToolCalls = first.toolCalls;
                const content = String(first.content || '');
                const reasoningContent = first.reasoningContent || undefined;
                if (reasoningContent)
                    await ctx.workspaceState.update(LAST_REASONING_KEY, reasoningContent);
                if (explicitToolCalls.length > 0) {
                    const normalizedToolCalls = explicitToolCalls.map((tc, i) => ({
                        ...tc,
                        id: String(tc?.id || tc?.tool_call_id || `call_${transcript.length}_${i}`),
                        function: {
                            ...tc?.function,
                            name: String(tc?.function?.name || tc?.name || 'unknown_tool')
                        }
                    }));
                    const assistantTurn = { role: 'assistant', content, tool_calls: normalizedToolCalls };
                    const persistedReasoning = reasoningContent || String(ctx.workspaceState.get(LAST_REASONING_KEY) || '');
                    assistantTurn.reasoning_content = persistedReasoning || '';
                    transcript.push(assistantTurn);
                    for (const tc of normalizedToolCalls) {
                        const runtimeToolToken = options?.toolInvocationToken;
                        const { content: result, id: verifiedId } = await executeToolCall(tc, runtimeToolToken);
                        transcript.push({ role: 'tool', tool_call_id: verifiedId, content: result });
                    }
                    // Atomic persistence before the follow-up API call.
                    const pruned = pruneTranscript(transcript);
                    all[sessionKey] = pruned;
                    await ctx.workspaceState.update(TRANSCRIPT_KEY, all);
                    transcript = pruned;
                    const finalizeBody = {
                        model: baseModel,
                        messages: toRequestMessages(transcript),
                        thinking: { type: effectiveThinkingType },
                        stream: false,
                        reasoning_effort: effectiveReasoningEffort
                    };
                    if (effectiveThinkingType !== 'enabled' || !effectiveReasoningEffort)
                        delete finalizeBody.reasoning_effort;
                    await ctx.globalState.update(LAST_PAYLOAD_KEY, JSON.stringify(finalizeBody, null, 2));
                    const second = await readDeepSeekStream(`${baseUrl()}/chat/completions`, finalizeBody, apiKey, progress, trace, abortController.signal);
                    finalText = sanitizeFinalText(String(second.content || ''));
                    transcript.push({ role: 'assistant', content: finalText, reasoning_content: second.reasoningContent || undefined });
                }
                else if (/<\s*read_file\b/i.test(content) || /<\s*read_git_state\b/i.test(content) || /<\s*list_tasks\b/i.test(content) || /<\s*DSML\b/i.test(content)) {
                    finalText = 'Model returned non-native tool markup. Expected JSON tool_calls only.';
                    transcript.push({ role: 'assistant', content: finalText, reasoning_content: reasoningContent });
                }
                else {
                    finalText = sanitizeFinalText(content);
                    transcript.push({ role: 'assistant', content: finalText, reasoning_content: reasoningContent });
                }
                transcript = pruneTranscript(transcript);
                if (!finalText)
                    finalText = 'No final answer returned after tool execution.';
                await persistPlanMemory(ctx, finalText);
                const handoff = extractSubAgentSuggestion(finalText);
                if (handoff) {
                    progress.report(new vscode.LanguageModelTextPart(`\n\nHandoff available: run command 'DeepSeek: Open Chat' and switch to ${handoff}.`));
                }
                progress.report(new vscode.LanguageModelTextPart(finalText));
            }
            finally {
                transcript = pruneTranscript(transcript);
                all[sessionKey] = transcript;
                await ctx.workspaceState.update(TRANSCRIPT_KEY, all);
                cancelSub.dispose();
            }
        },
        async provideTokenCount(_model, text) {
            if (typeof text === 'string')
                return Math.max(1, Math.ceil(text.length / 4));
            const joined = text.content.map((p) => (typeof p?.value === 'string' ? p.value : '')).join(' ');
            return Math.max(1, Math.ceil(joined.length / 4));
        }
    };
    ctx.subscriptions.push(vscode.lm.registerLanguageModelChatProvider('deepseek', provider));
}
function deactivate() { }
