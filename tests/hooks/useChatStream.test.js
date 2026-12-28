import {describe, it, expect, vi, beforeEach, afterEach} from 'vitest';
import {renderHook, act, waitFor} from '@testing-library/react';
import useChatStream from '../../src/hooks/useChatStream.js';

vi.mock('../../src/service/AuthService.js', () => ({
    default: {},
}));

/* The event constants and frame readers stay real; only the service calls are stubbed. */
vi.mock('../../src/service/ChatService.js', async (importOriginal) => ({
    ...(await importOriginal()),
    default: {
        handleStreamChunk: vi.fn(),
        chatStream: vi.fn().mockResolvedValue(undefined),
        /* Reached only through useStreamRecovery; default to a chat with no reply yet. */
        findChatDetails: vi.fn().mockResolvedValue({chatMessages: []}),
        chatStreamResume: vi.fn().mockResolvedValue('unavailable'),
        cancelStream: vi.fn().mockResolvedValue(null),
    },
}));

function runStartedFrame({threadId = 'chat-1', userMessageId = 'user-message-1', id} = {}) {
    return {
        event: 'RUN_STARTED',
        ...(id ? {id} : {}),
        data: JSON.stringify({
            type: 'RUN_STARTED',
            threadId,
            runId: 'run-1',
            input: {threadId, runId: 'run-1', messages: [{id: userMessageId, role: 'user', content: 'hello'}], tools: []},
        }),
    };
}

function runFinishedFrame(threadId = 'chat-1') {
    return {
        event: 'RUN_FINISHED',
        data: JSON.stringify({type: 'RUN_FINISHED', threadId, runId: 'run-1', result: {id: threadId}}),
    };
}

vi.mock('../../src/service/StreamService.js', () => ({
    default: {
        handleStreamError: vi.fn(),
        isTransientStreamDisconnect: vi.fn().mockReturnValue(false),
    },
}));

vi.mock('../../src/context/useSharedData.jsx', () => ({
    useSharedData: vi.fn(),
}));

vi.mock('react-toastify', () => ({
    toast: Object.assign(vi.fn(), {error: vi.fn()}),
}));

/*
 * Recovery keys off page visibility, which the runner does not reliably provide. Stubbing the
 * module keeps these tests deciding for themselves whether the page was backgrounded.
 */
vi.mock('../../src/util/pageLifecycle.js', () => ({
    isPageHidden: vi.fn().mockReturnValue(false),
    observePageHidden: vi.fn().mockReturnValue(() => {}),
    observePageResumed: vi.fn().mockReturnValue(() => {}),
}));

import chatService from '../../src/service/ChatService.js';
import streamService from '../../src/service/StreamService.js';
import {useSharedData} from '../../src/context/useSharedData.jsx';
import {isPageHidden, observePageHidden, observePageResumed} from '../../src/util/pageLifecycle.js';
import {toast} from 'react-toastify';
import {ApiError} from '../../src/client/ApiClient.js';
import {NO_MODEL_ACCESS_MESSAGE} from '../../src/service/LlmKeyService.js';
import activeTurnRegistry from '../../src/util/activeTurnRegistry.js';

/*
 * A turn that hangs until its signal fires, so a test can hold a stream open and then abandon
 * the conversation underneath it. Returns a getter for the captured signal.
 */
function hangingStreamUntilAborted() {
    let capturedSignal = null;

    chatService.chatStream.mockImplementationOnce((payload, chatId, {signal}) => {
        capturedSignal = signal;

        return new Promise((_resolve, reject) => {
            signal.addEventListener('abort', () => {
                reject(Object.assign(new Error('aborted'), {name: 'AbortError'}));
            });
        });
    });

    return () => capturedSignal;
}

function makeAttachmentTray(overrides = {}) {
    return {
        hasPendingUploads: false,
        commitCaptions: vi.fn().mockResolvedValue([]),
        clearTray: vi.fn(),
        restoreTray: vi.fn(),
        ...overrides,
    };
}

function readyEntry(overrides = {}) {
    return {
        trayKey: 'tray-1',
        attachmentId: 'attachment-1',
        fileName: 'screenshot.png',
        contentType: 'image/png',
        fileSizeBytes: 1024,
        localObjectUrl: 'blob:local-1',
        uploadedCaption: '',
        captionCommitFailed: false,
        status: 'ready',
        ...overrides,
    };
}

/*
 * Nothing cancels the turn server-side, so what matters here is that this client stops listening.
 * Without it the frames still arriving are appended to whatever bubble now ends the transcript —
 * on a cleared one that is the welcome message, and the answer to a conversation the user has
 * left streams into the blank "new chat" screen.
 */
describe('abandoning the conversation mid-turn', () => {
    let options;
    let chatInputRef;

    beforeEach(() => {
        chatInputRef = {current: {style: {height: '20px'}, focus: vi.fn()}};
        useSharedData.mockReturnValue({chatInputRef});

        options = {
            chatId: 'chat-a',
            chatHistory: [{type: 'ASSISTANT', text: 'welcome', _key: '1', ephemeral: true}],
            setChatHistory: vi.fn(),
            appendToLastAIMessage: vi.fn(),
            appendNotificationToLastAIMessage: vi.fn(),
            updateSeededNotificationText: vi.fn(),
            stopStreamingLastAIMessage: vi.fn(),
            finalizeLastAIMessage: vi.fn(),
            ensureChatIdFromResponse: vi.fn(),
            appendErrorMessage: vi.fn(),
            activeElicitation: null,
            setActiveElicitation: vi.fn(),
            setElicitationSubmitting: vi.fn(),
            setElicitationValues: vi.fn(),
            getSelectedCommandRef: {current: null},
        };
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    it('aborts the stream that is still running', async () => {
        const readSignal = hangingStreamUntilAborted();

        const {result} = renderHook(() => useChatStream(options));

        act(() => {
            result.current.setInputValue('tell me about kafka');
        });

        act(() => {
            void result.current.handleSubmit();
        });

        await waitFor(() => expect(readSignal()).not.toBeNull());
        expect(readSignal().aborted).toBe(false);

        act(() => {
            result.current.abortActiveStream();
        });

        expect(readSignal().aborted).toBe(true);

        /* An abort is a clean end, not a failure: no error surfaces and the turn stops loading. */
        await waitFor(() => expect(result.current.loading).toBe(false));
        expect(options.appendErrorMessage).not.toHaveBeenCalled();
        expect(streamService.handleStreamError).not.toHaveBeenCalled();
    });

    it('is safe to call when no turn is running', () => {
        const {result} = renderHook(() => useChatStream(options));

        expect(() => result.current.abortActiveStream()).not.toThrow();
        expect(chatService.chatStream).not.toHaveBeenCalled();
    });
});

describe('useChatStream', () => {
    let options;
    let setChatHistory;
    let chatInputRef;

    beforeEach(() => {
        setChatHistory = vi.fn();
        chatInputRef = {current: {style: {height: '20px'}, focus: vi.fn()}};
        useSharedData.mockReturnValue({chatInputRef});

        options = {
            chatId: null,
            chatHistory: [{type: 'ASSISTANT', text: 'welcome', _key: '1', ephemeral: true}],
            setChatHistory,
            appendToLastAIMessage: vi.fn(),
            appendNotificationToLastAIMessage: vi.fn(),
            updateSeededNotificationText: vi.fn(),
            stopStreamingLastAIMessage: vi.fn(),
            finalizeLastAIMessage: vi.fn(),
            ensureChatIdFromResponse: vi.fn(),
            appendErrorMessage: vi.fn(),
            activeElicitation: null,
            setActiveElicitation: vi.fn(),
            setElicitationSubmitting: vi.fn(),
            setElicitationValues: vi.fn(),
            getSelectedCommandRef: {current: null},
        };
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    it('initial state', () => {
        const {result} = renderHook(() => useChatStream(options));

        expect(result.current.loading).toBe(false);
        expect(result.current.inputValue).toBe('');
    });

    it('handleInputChange', () => {
        const {result} = renderHook(() => useChatStream(options));

        act(() => {
            result.current.handleInputChange({target: {value: 'hello'}});
        });

        expect(result.current.inputValue).toBe('hello');
    });

    it('handleSubmit with empty input', async () => {
        const {result} = renderHook(() => useChatStream(options));

        await act(async () => {
            await result.current.handleSubmit();
        });

        expect(chatService.chatStream).not.toHaveBeenCalled();
        expect(setChatHistory).not.toHaveBeenCalled();
    });

    it('handleSubmit success flow', async () => {
        const {result} = renderHook(() => useChatStream(options));

        act(() => {
            result.current.handleInputChange({target: {value: 'user question'}});
        });

        await act(async () => {
            await result.current.handleSubmit();
        });

        expect(setChatHistory).toHaveBeenCalledTimes(1);
        const nextHistory = setChatHistory.mock.calls[0][0];
        expect(nextHistory).toHaveLength(2);
        expect(nextHistory[0]).toMatchObject({type: 'USER', text: 'user question'});
        expect(nextHistory[1]).toMatchObject({type: 'ASSISTANT', text: '', isStreaming: true});
        expect(chatService.chatStream).toHaveBeenCalledTimes(1);
        expect(chatService.chatStream).toHaveBeenCalledWith(
            {chatMessage: 'user question'},
            options.chatId,
            expect.objectContaining({
                onChunk: expect.any(Function),
                signal: expect.any(AbortSignal),
            })
        );
    });

    it('handleSubmit abort', async () => {
        const abortError = new Error('aborted');
        abortError.name = 'AbortError';
        chatService.chatStream.mockRejectedValueOnce(abortError);

        const {result} = renderHook(() => useChatStream(options));

        act(() => {
            result.current.handleInputChange({target: {value: 'user question'}});
        });

        await act(async () => {
            await result.current.handleSubmit();
        });

        expect(streamService.handleStreamError).not.toHaveBeenCalled();
        expect(options.appendErrorMessage).not.toHaveBeenCalled();
    });

    it('handleSubmit error', async () => {
        chatService.chatStream.mockRejectedValueOnce(new Error('stream failed'));

        const {result} = renderHook(() => useChatStream(options));

        act(() => {
            result.current.handleInputChange({target: {value: 'user question'}});
        });

        await act(async () => {
            await result.current.handleSubmit();
        });

        expect(streamService.handleStreamError).toHaveBeenCalledTimes(1);
    });

    it('handleSubmit with commands', async () => {
        options.getSelectedCommandRef = {current: vi.fn(() => 'agile')};
        const {result} = renderHook(() => useChatStream(options));

        act(() => {
            result.current.handleInputChange({target: {value: '/agile show board'}});
        });

        await act(async () => {
            await result.current.handleSubmit();
        });

        expect(chatService.chatStream).toHaveBeenCalledWith(
            {chatMessage: '/agile show board', commands: ['agile']},
            options.chatId,
            expect.objectContaining({
                onChunk: expect.any(Function),
                signal: expect.any(AbortSignal),
            })
        );
    });

    it('handleSubmit without commands', async () => {
        options.getSelectedCommandRef = {current: vi.fn(() => null)};
        const {result} = renderHook(() => useChatStream(options));

        act(() => {
            result.current.handleInputChange({target: {value: 'hello'}});
        });

        await act(async () => {
            await result.current.handleSubmit();
        });

        const payload = chatService.chatStream.mock.calls[0][0];
        expect(payload).toEqual({chatMessage: 'hello'});
        expect(payload.commands).toBeUndefined();
    });

    it('sendCommandTurn sends the command and text and leaves the composer alone', async () => {
        const {result} = renderHook(() => useChatStream(options));

        act(() => {
            result.current.handleInputChange({target: {value: 'a draft I am typing'}});
        });

        let sent;
        await act(async () => {
            sent = await result.current.sendCommandTurn('logs', 'Analyze the error shown in this chat at 2026-11-05T17:27:20Z');
        });

        expect(sent).toBe(true);
        expect(chatService.chatStream.mock.calls[0][0]).toEqual({
            chatMessage: 'Analyze the error shown in this chat at 2026-11-05T17:27:20Z', commands: ['logs'],
        });
        expect(result.current.inputValue).toBe('a draft I am typing');
        expect(chatInputRef.current.style.height).toBe('20px');
        const nextHistory = setChatHistory.mock.calls[0][0];
        expect(nextHistory[0]).toMatchObject({type: 'USER', commands: ['logs']});
    });

    it('sendCommandTurn refuses while a turn is running', async () => {
        let resolveStream;
        chatService.chatStream.mockImplementationOnce(() => new Promise((resolve) => {
            resolveStream = resolve;
        }));
        const {result} = renderHook(() => useChatStream(options));

        act(() => {
            result.current.handleInputChange({target: {value: 'question'}});
        });
        act(() => {
            result.current.handleSubmit();
        });

        let sent;
        await act(async () => {
            sent = await result.current.sendCommandTurn('logs', 'Analyze');
        });

        expect(sent).toBe(false);
        expect(chatService.chatStream).toHaveBeenCalledTimes(1);
        await act(async () => resolveStream());
    });

    it('sends a bare command with an empty message', async () => {
        options.getSelectedCommandRef = {current: vi.fn(() => 'summarize')};
        const {result} = renderHook(() => useChatStream(options));

        await act(async () => {
            await result.current.handleSubmit();
        });

        expect(chatService.chatStream).toHaveBeenCalledTimes(1);
        expect(chatService.chatStream.mock.calls[0][0]).toEqual({chatMessage: '', commands: ['summarize']});

        const nextHistory = setChatHistory.mock.calls[0][0];
        expect(nextHistory[0]).toMatchObject({type: 'USER', text: '', commands: ['summarize']});
    });

    it('sends the command argument whole, without splitting on slashes', async () => {
        options.getSelectedCommandRef = {current: vi.fn(() => 'summarize')};
        const {result} = renderHook(() => useChatStream(options));

        act(() => {
            result.current.handleInputChange({target: {value: '  pricing/q3 2026  '}});
        });

        await act(async () => {
            await result.current.handleSubmit();
        });

        expect(chatService.chatStream.mock.calls[0][0]).toEqual({chatMessage: 'pricing/q3 2026', commands: ['summarize']});
    });

    it('reports that nothing was sent when there is neither text nor a command', async () => {
        const {result} = renderHook(() => useChatStream(options));

        let submitted;
        await act(async () => {
            submitted = await result.current.handleSubmit();
        });

        expect(submitted).toBe(false);
        expect(chatService.chatStream).not.toHaveBeenCalled();
    });

    it('reports that nothing was sent while an upload is still pending', async () => {
        options.getSelectedCommandRef = {current: vi.fn(() => 'summarize')};
        options.attachmentTray = {hasPendingUploads: true};
        const {result} = renderHook(() => useChatStream(options));

        let submitted;
        await act(async () => {
            submitted = await result.current.handleSubmit();
        });

        expect(submitted).toBe(false);
        expect(chatService.chatStream).not.toHaveBeenCalled();
    });

    it('reports a turn that was sent', async () => {
        options.getSelectedCommandRef = {current: vi.fn(() => 'summarize')};
        const {result} = renderHook(() => useChatStream(options));

        let submitted;
        await act(async () => {
            submitted = await result.current.handleSubmit();
        });

        expect(submitted).toBe(true);
    });

    it('keeps no command on a plain user message', async () => {
        const {result} = renderHook(() => useChatStream(options));

        act(() => {
            result.current.handleInputChange({target: {value: 'hello'}});
        });

        await act(async () => {
            await result.current.handleSubmit();
        });

        expect(setChatHistory.mock.calls[0][0][0].commands).toEqual([]);
    });

    it('sends a new chat pending model with its first message', async () => {
        options.pendingModel = 'openai/gpt-4o';
        const {result} = renderHook(() => useChatStream(options));

        act(() => {
            result.current.handleInputChange({target: {value: 'hello'}});
        });

        await act(async () => {
            await result.current.handleSubmit();
        });

        expect(chatService.chatStream.mock.calls[0][0]).toEqual({chatMessage: 'hello', model: 'openai/gpt-4o'});
    });

    it('never sends a model on an existing chat', async () => {
        options.chatId = 'chat-1';
        options.pendingModel = 'openai/gpt-4o';
        const {result} = renderHook(() => useChatStream(options));

        act(() => {
            result.current.handleInputChange({target: {value: 'hello'}});
        });

        await act(async () => {
            await result.current.handleSubmit();
        });

        expect('model' in chatService.chatStream.mock.calls[0][0]).toBe(false);
    });

    it('keeps the pending model separate from a selected command', async () => {
        options.pendingModel = 'openai/gpt-4o';
        options.getSelectedCommandRef = {current: vi.fn(() => 'summarize')};
        const {result} = renderHook(() => useChatStream(options));

        await act(async () => {
            await result.current.handleSubmit();
        });

        expect(chatService.chatStream.mock.calls[0][0]).toEqual({chatMessage: '', commands: ['summarize'], model: 'openai/gpt-4o'});
    });

    it('clears the model notice when a turn is sent', async () => {
        options.clearModelNotice = vi.fn();
        const {result} = renderHook(() => useChatStream(options));

        act(() => {
            result.current.handleInputChange({target: {value: 'hello'}});
        });

        await act(async () => {
            await result.current.handleSubmit();
        });

        expect(options.clearModelNotice).toHaveBeenCalledTimes(1);
    });

    it('handleStreamChunk', () => {
        const {result} = renderHook(() => useChatStream(options));
        const rawPayload = {event: 'TEXT_MESSAGE_CONTENT', data: '{"messageId":"wire-1","delta":"hello"}'};

        act(() => {
            result.current.handleStreamChunk(rawPayload);
        });

        expect(chatService.handleStreamChunk).toHaveBeenCalledWith(rawPayload, {
            activeElicitation: options.activeElicitation,
            chatId: options.chatId,
            appendToLastAIMessage: options.appendToLastAIMessage,
            appendNotificationMessage: options.appendNotificationToLastAIMessage,
            ensureChatIdFromResponse: options.ensureChatIdFromResponse,
            finalizeLastAIMessage: options.finalizeLastAIMessage,
            stopStreamingLastAIMessage: options.stopStreamingLastAIMessage,
            appendSystemMessage: options.appendSystemMessage,
            isCancelling: false,
            setActiveElicitation: options.setActiveElicitation,
            setElicitationSubmitting: options.setElicitationSubmitting,
            setElicitationValues: options.setElicitationValues,
            appendErrorMessage: options.appendErrorMessage,
            adoptMessageId: options.adoptMessageIdForLastUserMessage,
        });
    });

    it('handleStreamChunk hands the router the sound player and the metadata merge', () => {
        const playSound = vi.fn();
        const mergeMetadataIntoLastAIMessage = vi.fn();
        const {result} = renderHook(() => useChatStream({...options, playSound, mergeMetadataIntoLastAIMessage}));

        act(() => {
            result.current.handleStreamChunk({event: 'TEXT_MESSAGE_START', data: '{"messageId":"wire-1"}'});
        });

        const routedHandlers = chatService.handleStreamChunk.mock.calls[0][1];
        expect(routedHandlers.playSound).toBe(playSound);
        expect(routedHandlers.mergeMessageMetadata).toBe(mergeMetadataIntoLastAIMessage);
    });
});

describe('useChatStream with attachments', () => {
    let options;
    let setChatHistory;
    let chatInputRef;

    function emitInit(chunkOptions) {
        chunkOptions.onChunk(runStartedFrame());
    }

    function emitDone(chunkOptions) {
        chunkOptions.onChunk(runFinishedFrame());
    }

    beforeEach(() => {
        setChatHistory = vi.fn();
        chatInputRef = {current: {style: {height: '20px'}, focus: vi.fn()}};
        useSharedData.mockReturnValue({chatInputRef});

        options = {
            chatId: null,
            chatHistory: [],
            setChatHistory,
            appendToLastAIMessage: vi.fn(),
            appendNotificationToLastAIMessage: vi.fn(),
            updateSeededNotificationText: vi.fn(),
            stopStreamingLastAIMessage: vi.fn(),
            finalizeLastAIMessage: vi.fn(),
            ensureChatIdFromResponse: vi.fn(),
            adoptMessageIdForLastUserMessage: vi.fn(),
            appendErrorMessage: vi.fn(),
            activeElicitation: null,
            setActiveElicitation: vi.fn(),
            setElicitationSubmitting: vi.fn(),
            setElicitationValues: vi.fn(),
            getSelectedCommandRef: {current: null},
            attachmentTray: makeAttachmentTray(),
        };

        chatService.chatStream.mockImplementation(async (payload, chatId, chunkOptions) => {
            emitInit(chunkOptions);
            emitDone(chunkOptions);
        });
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    async function submitWith(result, messageText) {
        act(() => {
            result.current.handleInputChange({target: {value: messageText}});
        });

        await act(async () => {
            await result.current.handleSubmit();
        });
    }

    it('sends attachmentIds and renders optimistic attachments on the USER message', async () => {
        options.attachmentTray = makeAttachmentTray({
            commitCaptions: vi.fn().mockResolvedValue([readyEntry({uploadedCaption: 'the error banner'})]),
        });

        const {result} = renderHook(() => useChatStream(options));
        await submitWith(result, 'what is wrong here');

        const payload = chatService.chatStream.mock.calls[0][0];
        expect(payload.attachmentIds).toEqual(['attachment-1']);

        const nextHistory = setChatHistory.mock.calls[0][0];
        expect(nextHistory[0].attachments).toEqual([{
            id: 'attachment-1',
            fileName: 'screenshot.png',
            description: 'the error banner',
            contentType: 'image/png',
            fileSizeBytes: 1024,
            localObjectUrl: 'blob:local-1',
        }]);
    });

    it('omits attachmentIds entirely when the tray is empty', async () => {
        const {result} = renderHook(() => useChatStream(options));
        await submitWith(result, 'plain message');

        const payload = chatService.chatStream.mock.calls[0][0];
        expect(payload).toEqual({chatMessage: 'plain message'});
        expect('attachmentIds' in payload).toBe(false);
    });

    it('blocks the send while an upload is still in flight', async () => {
        options.attachmentTray = makeAttachmentTray({hasPendingUploads: true});

        const {result} = renderHook(() => useChatStream(options));
        await submitWith(result, 'too early');

        expect(chatService.chatStream).not.toHaveBeenCalled();
        expect(options.attachmentTray.commitCaptions).not.toHaveBeenCalled();
    });

    it('clears the tray only after init arrives, never before the stream', async () => {
        const clearTray = vi.fn();
        options.attachmentTray = makeAttachmentTray({
            clearTray,
            commitCaptions: vi.fn().mockResolvedValue([readyEntry()]),
        });

        chatService.chatStream.mockImplementation(async (payload, chatId, chunkOptions) => {
            expect(clearTray).not.toHaveBeenCalled();
            emitInit(chunkOptions);
            emitDone(chunkOptions);
        });

        const {result} = renderHook(() => useChatStream(options));
        await submitWith(result, 'look at this');

        expect(clearTray).toHaveBeenCalledTimes(1);
        expect(options.attachmentTray.restoreTray).not.toHaveBeenCalled();
    });

    it('restores the tray and the typed text when the stream ends without init', async () => {
        const settledEntries = [readyEntry()];
        options.attachmentTray = makeAttachmentTray({
            commitCaptions: vi.fn().mockResolvedValue(settledEntries),
        });

        chatService.chatStream.mockResolvedValue(undefined);

        const {result} = renderHook(() => useChatStream(options));
        await submitWith(result, 'look at this');

        expect(options.attachmentTray.restoreTray).toHaveBeenCalledWith(settledEntries);
        expect(options.attachmentTray.clearTray).not.toHaveBeenCalled();
        expect(result.current.inputValue).toBe('look at this');
        expect(options.appendErrorMessage).toHaveBeenCalledWith(expect.stringContaining('restored'));

        const droppedHistory = setChatHistory.mock.calls[setChatHistory.mock.calls.length - 1][0];
        expect(droppedHistory).toEqual([]);
    });

    it('mentions the slash command in the failure copy when the send carried one', async () => {
        options.attachmentTray = makeAttachmentTray({
            commitCaptions: vi.fn().mockResolvedValue([readyEntry()]),
        });
        options.getSelectedCommandRef = {current: vi.fn(() => 'agile')};

        chatService.chatStream.mockResolvedValue(undefined);

        const {result} = renderHook(() => useChatStream(options));
        await submitWith(result, '/agile look at this');

        expect(options.appendErrorMessage).toHaveBeenCalledWith(expect.stringContaining('re-select the command'));
    });

    /* The continue-chat PUT path may legitimately never emit `init`; `done` is what matters. */
    it('does not treat a missing init as a failure when nothing was attached', async () => {
        chatService.chatStream.mockImplementation(async (payload, chatId, chunkOptions) => {
            emitDone(chunkOptions);
        });

        const {result} = renderHook(() => useChatStream(options));
        await submitWith(result, 'plain message');

        expect(options.attachmentTray.restoreTray).not.toHaveBeenCalled();
        expect(options.attachmentTray.clearTray).toHaveBeenCalledTimes(1);
        expect(options.appendErrorMessage).not.toHaveBeenCalled();
    });

    it('resumes a stream that dies after init, without offering the spent ids for retry', async () => {
        options.attachmentTray = makeAttachmentTray({
            commitCaptions: vi.fn().mockResolvedValue([readyEntry()]),
        });

        chatService.chatStream.mockImplementation(async (payload, chatId, chunkOptions) => {
            emitInit(chunkOptions);
        });

        const {result} = renderHook(() => useChatStream(options));
        await submitWith(result, 'look at this');

        expect(chatService.chatStreamResume).toHaveBeenCalled();
        expect(options.appendErrorMessage).not.toHaveBeenCalled();
        expect(options.attachmentTray.restoreTray).not.toHaveBeenCalled();
        expect(options.attachmentTray.clearTray).toHaveBeenCalledTimes(1);
    });

    /*
     * The answer's POST has no body — the rest of the turn can only arrive on this connection, so
     * losing it while a question is open is a truncated turn like any other, and is resumed like one.
     */
    it('resumes a stream that drops while an elicitation is still open', async () => {
        chatService.chatStream.mockImplementation(async (payload, chatId, chunkOptions) => {
            emitInit(chunkOptions);
            chunkOptions.onChunk({event: 'TOOL_CALL_START', data: '{"toolCallId":"elicitation-1","toolCallName":"elicitation"}'});
            chunkOptions.onChunk({
                event: 'TOOL_CALL_ARGS',
                data: JSON.stringify({
                    toolCallId: 'elicitation-1',
                    delta: JSON.stringify({elicitationId: 'elicitation-1', chatId: 'chat-1'}),
                }),
            });
        });

        const {result} = renderHook(() => useChatStream(options));
        await submitWith(result, 'plain message');

        expect(chatService.chatStreamResume).toHaveBeenCalled();
        expect(options.appendErrorMessage).not.toHaveBeenCalled();
    });

    it('escalates the seeded step to warm-up copy while the vision pass is silent', async () => {
        vi.useFakeTimers();

        options.attachmentTray = makeAttachmentTray({
            commitCaptions: vi.fn().mockResolvedValue([readyEntry()]),
        });

        chatService.chatStream.mockImplementation(async (payload, chatId, chunkOptions) => {
            vi.advanceTimersByTime(20000);
            emitInit(chunkOptions);
            emitDone(chunkOptions);
        });

        const {result} = renderHook(() => useChatStream(options));
        await submitWith(result, 'look at this');

        expect(options.updateSeededNotificationText).toHaveBeenCalledWith(
            expect.stringContaining('warming up')
        );

        vi.useRealTimers();
    });

    it('leaves no warm-up timer behind once the stream finishes', async () => {
        vi.useFakeTimers();

        options.attachmentTray = makeAttachmentTray({
            commitCaptions: vi.fn().mockResolvedValue([readyEntry()]),
        });

        const {result} = renderHook(() => useChatStream(options));
        await submitWith(result, 'look at this');

        act(() => {
            vi.advanceTimersByTime(60000);
        });

        expect(options.updateSeededNotificationText).not.toHaveBeenCalled();

        vi.useRealTimers();
    });

    it('still sends a lost-caption image and warns rather than erroring', async () => {
        options.attachmentTray = makeAttachmentTray({
            commitCaptions: vi.fn().mockResolvedValue([readyEntry({captionCommitFailed: true})]),
        });

        const {result} = renderHook(() => useChatStream(options));
        await submitWith(result, 'look at this');

        expect(chatService.chatStream.mock.calls[0][0].attachmentIds).toEqual(['attachment-1']);
        expect(options.appendErrorMessage).not.toHaveBeenCalled();
        expect(result.current.attachmentNotice).toContain('screenshot.png');
        expect(options.attachmentTray.clearTray).toHaveBeenCalledTimes(1);
    });

    it('seeds one vision step on the AI placeholder when attachments are sent', async () => {
        options.attachmentTray = makeAttachmentTray({
            commitCaptions: vi.fn().mockResolvedValue([
                readyEntry(),
                readyEntry({trayKey: 'tray-2', attachmentId: 'attachment-2', fileName: 'two.png'}),
            ]),
        });

        const {result} = renderHook(() => useChatStream(options));
        await submitWith(result, 'look at these');

        const aiPlaceholder = setChatHistory.mock.calls[0][0][1];
        expect(aiPlaceholder.notifications).toEqual(['Reading 2 files…']);
        expect(aiPlaceholder.hasSeededNotification).toBe(true);
    });

    it('uses the singular form for one file', async () => {
        options.attachmentTray = makeAttachmentTray({
            commitCaptions: vi.fn().mockResolvedValue([readyEntry()]),
        });

        const {result} = renderHook(() => useChatStream(options));
        await submitWith(result, 'look at this');

        expect(setChatHistory.mock.calls[0][0][1].notifications).toEqual(['Reading 1 file…']);
    });

    it('seeds nothing when no attachments were sent', async () => {
        const {result} = renderHook(() => useChatStream(options));
        await submitWith(result, 'plain message');

        const aiPlaceholder = setChatHistory.mock.calls[0][0][1];
        expect(aiPlaceholder.notifications).toEqual([]);
        expect(aiPlaceholder.hasSeededNotification).toBe(false);
    });

    it('drops entries whose upload never produced an id', async () => {
        options.attachmentTray = makeAttachmentTray({
            commitCaptions: vi.fn().mockResolvedValue([
                readyEntry(),
                readyEntry({trayKey: 'tray-2', attachmentId: null, fileName: 'failed.png'}),
            ]),
        });

        const {result} = renderHook(() => useChatStream(options));
        await submitWith(result, 'look at this');

        expect(chatService.chatStream.mock.calls[0][0].attachmentIds).toEqual(['attachment-1']);
        expect(setChatHistory.mock.calls[0][0][0].attachments).toHaveLength(1);
    });
});

/* Name deliberately avoids the "useChatStream" prefix, so that suite stays runnable alone. */
describe('backgrounded disconnect recovery', () => {
    let options;
    let setChatHistory;
    let chatInputRef;

    function emitInit(chunkOptions) {
        chunkOptions.onChunk(runStartedFrame());
    }

    /* The page went into the background at some point during the turn and is back now. */
    function simulateBackgroundedDuringTurn() {
        observePageHidden.mockImplementation((callback) => {
            callback();

            return () => {};
        });
        isPageHidden.mockReturnValue(false);
    }

    beforeEach(() => {
        setChatHistory = vi.fn();
        chatInputRef = {current: {style: {height: '20px'}, focus: vi.fn()}};
        useSharedData.mockReturnValue({chatInputRef});

        isPageHidden.mockReturnValue(false);
        observePageHidden.mockImplementation(() => () => {});
        streamService.isTransientStreamDisconnect.mockReturnValue(false);
        chatService.findChatDetails.mockResolvedValue({chatMessages: []});
        chatService.chatStreamResume.mockResolvedValue('unavailable');

        options = {
            chatId: null,
            chatHistory: [],
            setChatHistory,
            appendToLastAIMessage: vi.fn(),
            appendNotificationToLastAIMessage: vi.fn(),
            updateSeededNotificationText: vi.fn(),
            stopStreamingLastAIMessage: vi.fn(),
            reloadChatHistory: vi.fn().mockResolvedValue(undefined),
            finalizeLastAIMessage: vi.fn(),
            ensureChatIdFromResponse: vi.fn(),
            adoptMessageIdForLastUserMessage: vi.fn(),
            appendErrorMessage: vi.fn(),
            activeElicitation: null,
            setActiveElicitation: vi.fn(),
            setElicitationSubmitting: vi.fn(),
            setElicitationValues: vi.fn(),
            getSelectedCommandRef: {current: null},
            attachmentTray: makeAttachmentTray(),
        };
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    async function submitWith(result, messageText) {
        act(() => {
            result.current.handleInputChange({target: {value: messageText}});
        });

        await act(async () => {
            await result.current.handleSubmit();
        });
    }

    it('recovers instead of surfacing a network error when the stream throws while backgrounded', async () => {
        simulateBackgroundedDuringTurn();
        streamService.isTransientStreamDisconnect.mockReturnValue(true);
        chatService.chatStream.mockImplementation(async (payload, chatId, chunkOptions) => {
            emitInit(chunkOptions);
            throw new TypeError('Load failed');
        });

        const {result} = renderHook(() => useChatStream(options));
        await submitWith(result, 'tell me about the thing');

        expect(streamService.handleStreamError).not.toHaveBeenCalled();
        expect(options.appendErrorMessage).not.toHaveBeenCalled();
        expect(chatService.chatStreamResume).toHaveBeenCalled();
        /* The turn is bound, so the ids are spent and the tray must not come back. */
        expect(options.attachmentTray.clearTray).toHaveBeenCalled();
    });

    it('recovers instead of the stopped-early error when the stream ends with no terminal frame', async () => {
        simulateBackgroundedDuringTurn();
        chatService.chatStream.mockImplementation(async (payload, chatId, chunkOptions) => {
            emitInit(chunkOptions);
        });

        const {result} = renderHook(() => useChatStream(options));
        await submitWith(result, 'tell me about the thing');

        expect(options.appendErrorMessage).not.toHaveBeenCalled();
        expect(chatService.chatStreamResume).toHaveBeenCalled();
    });

    it('reconciles the turn from the server once the reply is persisted', async () => {
        simulateBackgroundedDuringTurn();
        chatService.findChatDetails.mockResolvedValue({
            chatMessages: [
                {id: 'user-message-1', messageType: 'USER', message: 'tell me about the thing'},
                {id: 'ai-message-1', messageType: 'ASSISTANT', message: 'Here is the answer.'},
            ],
        });
        chatService.chatStream.mockImplementation(async (payload, chatId, chunkOptions) => {
            emitInit(chunkOptions);
        });

        const {result} = renderHook(() => useChatStream(options));
        await submitWith(result, 'tell me about the thing');

        await waitFor(() => {
            expect(options.reloadChatHistory).toHaveBeenCalled();
        });

        expect(chatService.findChatDetails).toHaveBeenCalledWith('chat-1');
        /* Cleared before the reload, so the merge lets the server's text win. */
        expect(options.stopStreamingLastAIMessage).toHaveBeenCalled();
        expect(options.appendErrorMessage).not.toHaveBeenCalled();
    });

    it('resumes from the last event id it saw, verbatim', async () => {
        simulateBackgroundedDuringTurn();
        chatService.chatStream.mockImplementation(async (payload, chatId, chunkOptions) => {
            chunkOptions.onChunk(runStartedFrame({id: '1754062831234-0'}));
            chunkOptions.onChunk({event: 'TEXT_MESSAGE_CONTENT', id: '1754062831251-1', data: '{"delta":"partial"}'});
        });

        const {result} = renderHook(() => useChatStream(options));
        await submitWith(result, 'tell me about the thing');

        await waitFor(() => {
            expect(chatService.chatStreamResume).toHaveBeenCalled();
        });

        const [resumedChatId, resumedCursor] = chatService.chatStreamResume.mock.calls[0];
        expect(resumedChatId).toBe('chat-1');
        expect(resumedCursor).toBe('1754062831251-1');
    });

    it('recovers a backgrounded stream that dropped while an elicitation was open', async () => {
        simulateBackgroundedDuringTurn();
        chatService.chatStream.mockImplementation(async (payload, chatId, chunkOptions) => {
            emitInit(chunkOptions);
            chunkOptions.onChunk({
                event: 'TOOL_CALL_ARGS',
                id: '1754062831260-0',
                data: JSON.stringify({
                    toolCallId: 'elicitation-1',
                    delta: JSON.stringify({elicitationId: 'elicitation-1', chatId: 'chat-1'}),
                }),
            });
        });

        const {result} = renderHook(() => useChatStream(options));
        await submitWith(result, 'delete the ticket');

        await waitFor(() => {
            expect(chatService.chatStreamResume).toHaveBeenCalled();
        });

        const [resumedChatId, resumedCursor] = chatService.chatStreamResume.mock.calls[0];
        expect(resumedChatId).toBe('chat-1');
        expect(resumedCursor).toBe('1754062831260-0');
        expect(options.appendErrorMessage).not.toHaveBeenCalled();
    });

    it('recovers from a network failure while the page stayed in view', async () => {
        streamService.isTransientStreamDisconnect.mockReturnValue(true);
        chatService.chatStream.mockImplementation(async (payload, chatId, chunkOptions) => {
            emitInit(chunkOptions);
            throw new TypeError('Failed to fetch');
        });

        const {result} = renderHook(() => useChatStream(options));
        await submitWith(result, 'tell me about the thing');

        expect(streamService.handleStreamError).not.toHaveBeenCalled();
        expect(options.appendErrorMessage).not.toHaveBeenCalled();
        expect(chatService.chatStreamResume).toHaveBeenCalled();
    });

    it('recovers a stream the idle watchdog gave up on', async () => {
        streamService.isTransientStreamDisconnect.mockReturnValue(true);
        chatService.chatStream.mockImplementation(async (payload, chatId, chunkOptions) => {
            emitInit(chunkOptions);
            throw Object.assign(new Error('The stream stopped sending data.'), {name: 'StreamStalledError'});
        });

        const {result} = renderHook(() => useChatStream(options));
        await submitWith(result, 'draw a lighthouse');

        expect(streamService.handleStreamError).not.toHaveBeenCalled();
        expect(chatService.chatStreamResume).toHaveBeenCalled();
    });

    it('resumes a stream that ended early while the page stayed in view', async () => {
        chatService.chatStream.mockImplementation(async (payload, chatId, chunkOptions) => {
            emitInit(chunkOptions);
        });

        const {result} = renderHook(() => useChatStream(options));
        await submitWith(result, 'tell me about the thing');

        expect(options.appendErrorMessage).not.toHaveBeenCalled();
        expect(chatService.chatStreamResume).toHaveBeenCalled();
    });

    it('still reports a stream that ended before the turn was bound to a chat', async () => {
        chatService.chatStream.mockImplementation(async () => {});

        const {result} = renderHook(() => useChatStream(options));
        await submitWith(result, 'tell me about the thing');

        expect(chatService.chatStreamResume).not.toHaveBeenCalled();
        expect(options.appendErrorMessage).toHaveBeenCalledWith(
            'The response stopped before it finished. Your message was sent — ask again to see the rest.',
        );
    });

    it('does not resume an existing chat whose send failed before RUN_STARTED', async () => {
        options.chatId = 'chat-existing';
        streamService.isTransientStreamDisconnect.mockReturnValue(true);
        chatService.chatStream.mockRejectedValue(new TypeError('Failed to fetch'));

        const {result} = renderHook(() => useChatStream(options));
        await submitWith(result, 'tell me about the thing');

        expect(chatService.chatStreamResume).not.toHaveBeenCalled();
        expect(streamService.handleStreamError).toHaveBeenCalled();
    });

    it('does not recover an attachment turn that never saw init', async () => {
        simulateBackgroundedDuringTurn();
        options.attachmentTray = makeAttachmentTray({
            commitCaptions: vi.fn().mockResolvedValue([readyEntry()]),
        });
        chatService.chatStream.mockImplementation(async () => {});

        const {result} = renderHook(() => useChatStream(options));
        await submitWith(result, 'look at this');

        expect(options.attachmentTray.restoreTray).toHaveBeenCalled();
        expect(options.appendErrorMessage).toHaveBeenCalled();
    });

    it('leaves an aborted stream alone', async () => {
        simulateBackgroundedDuringTurn();
        chatService.chatStream.mockImplementation(async (payload, chatId, chunkOptions) => {
            emitInit(chunkOptions);
            const abortError = new Error('aborted');
            abortError.name = 'AbortError';
            throw abortError;
        });

        const {result} = renderHook(() => useChatStream(options));
        await submitWith(result, 'tell me about the thing');

        expect(streamService.handleStreamError).not.toHaveBeenCalled();
    });
});

describe('stopping an active stream', () => {
    let options;
    let setChatHistory;
    let chatInputRef;

    function emitInit(chunkOptions, threadId = 'chat-1') {
        chunkOptions.onChunk(runStartedFrame({threadId}));
    }

    function emitDone(chunkOptions) {
        chunkOptions.onChunk(runFinishedFrame());
    }

    async function submitWith(result, messageText) {
        act(() => {
            result.current.handleInputChange({target: {value: messageText}});
        });

        await act(async () => {
            await result.current.handleSubmit();
        });
    }

    beforeEach(() => {
        setChatHistory = vi.fn();
        chatInputRef = {current: {style: {height: '20px'}, focus: vi.fn()}};
        useSharedData.mockReturnValue({chatInputRef});

        options = {
            chatId: 'chat-1',
            chatHistory: [],
            setChatHistory,
            appendToLastAIMessage: vi.fn(),
            appendNotificationToLastAIMessage: vi.fn(),
            updateSeededNotificationText: vi.fn(),
            stopStreamingLastAIMessage: vi.fn(),
            finalizeLastAIMessage: vi.fn(),
            ensureChatIdFromResponse: vi.fn(),
            adoptMessageIdForLastUserMessage: vi.fn(),
            appendErrorMessage: vi.fn(),
            activeElicitation: null,
            setActiveElicitation: vi.fn(),
            setElicitationSubmitting: vi.fn(),
            setElicitationValues: vi.fn(),
            getSelectedCommandRef: {current: null},
        };
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    it('is not active before a turn starts', () => {
        const {result} = renderHook(() => useChatStream(options));

        expect(result.current.streamActive).toBe(false);
    });

    it('becomes active once init arrives, and clears again on done', async () => {
        let capturedChunkOptions;

        chatService.chatStream.mockImplementation(async (payload, chatId, chunkOptions) => {
            capturedChunkOptions = chunkOptions;
            emitInit(chunkOptions);

            await waitFor(() => expect(result.current.streamActive).toBe(true));

            emitDone(chunkOptions);
        });

        const {result} = renderHook(() => useChatStream(options));
        await submitWith(result, 'tell me about kafka');

        expect(capturedChunkOptions).toBeDefined();
        expect(result.current.streamActive).toBe(false);
    });

    it('stopChat posts the cancel request for the resolved chat id and hides itself immediately', async () => {
        let capturedChunkOptions;
        let resolveChatStream;

        chatService.chatStream.mockImplementation((payload, chatId, chunkOptions) => {
            capturedChunkOptions = chunkOptions;
            emitInit(chunkOptions);

            return new Promise((resolve) => {
                resolveChatStream = resolve;
            });
        });

        const {result} = renderHook(() => useChatStream(options));

        act(() => {
            result.current.handleInputChange({target: {value: 'tell me about kafka'}});
        });

        act(() => {
            void result.current.handleSubmit();
        });

        await waitFor(() => expect(result.current.streamActive).toBe(true));

        let stopPromise;
        act(() => {
            stopPromise = result.current.stopChat();
        });

        /* Hidden synchronously — the caller does not wait on the POST to disable the button. */
        expect(result.current.streamActive).toBe(false);

        await act(async () => {
            await stopPromise;
        });

        expect(chatService.cancelStream).toHaveBeenCalledWith('chat-1');
        expect(chatService.cancelStream).toHaveBeenCalledTimes(1);

        emitDone(capturedChunkOptions);
        resolveChatStream();
        await act(async () => {});
    });

    it('marks a chunk arriving after stopChat as cancelling, so its text is not appended', async () => {
        let capturedChunkOptions;
        let resolveChatStream;

        chatService.chatStream.mockImplementation((payload, chatId, chunkOptions) => {
            capturedChunkOptions = chunkOptions;
            emitInit(chunkOptions);

            return new Promise((resolve) => {
                resolveChatStream = resolve;
            });
        });

        const {result} = renderHook(() => useChatStream(options));

        act(() => {
            result.current.handleInputChange({target: {value: 'tell me about kafka'}});
        });

        act(() => {
            void result.current.handleSubmit();
        });

        await waitFor(() => expect(result.current.streamActive).toBe(true));

        await act(async () => {
            await result.current.stopChat();
        });

        chatService.handleStreamChunk.mockClear();

        act(() => {
            capturedChunkOptions.onChunk({event: 'TEXT_MESSAGE_CONTENT', data: '{"delta":"late token"}'});
        });

        expect(chatService.handleStreamChunk).toHaveBeenCalledWith(
            {event: 'TEXT_MESSAGE_CONTENT', data: '{"delta":"late token"}'},
            expect.objectContaining({isCancelling: true}),
        );

        emitDone(capturedChunkOptions);
        resolveChatStream();
        await act(async () => {});
    });

    it('resolves the cancel target from the id learned on init, for a chat that had none yet', async () => {
        options.chatId = null;
        let resolveChatStream;

        chatService.chatStream.mockImplementation((payload, chatId, chunkOptions) => {
            emitInit(chunkOptions, 'brand-new-chat');

            return new Promise((resolve) => {
                resolveChatStream = resolve;
            });
        });

        const {result} = renderHook(() => useChatStream(options));

        act(() => {
            result.current.handleInputChange({target: {value: 'hello'}});
        });

        act(() => {
            void result.current.handleSubmit();
        });

        await waitFor(() => expect(result.current.streamActive).toBe(true));

        await act(async () => {
            await result.current.stopChat();
        });

        expect(chatService.cancelStream).toHaveBeenCalledWith('brand-new-chat');
        resolveChatStream();
        await act(async () => {});
    });

    it('is a no-op before init or after the turn has already ended', async () => {
        const {result} = renderHook(() => useChatStream(options));

        await act(async () => {
            await result.current.stopChat();
        });

        expect(chatService.cancelStream).not.toHaveBeenCalled();
    });

    it('a second click is a no-op — the cancel request is only sent once', async () => {
        let resolveChatStream;

        chatService.chatStream.mockImplementation((payload, chatId, chunkOptions) => {
            emitInit(chunkOptions);

            return new Promise((resolve) => {
                resolveChatStream = resolve;
            });
        });

        const {result} = renderHook(() => useChatStream(options));

        act(() => {
            result.current.handleInputChange({target: {value: 'tell me about kafka'}});
        });

        act(() => {
            void result.current.handleSubmit();
        });

        await waitFor(() => expect(result.current.streamActive).toBe(true));

        await act(async () => {
            await Promise.all([result.current.stopChat(), result.current.stopChat()]);
        });

        expect(chatService.cancelStream).toHaveBeenCalledTimes(1);
        resolveChatStream();
        await act(async () => {});
    });

    it('shows an error toast when the cancel request fails, without disturbing the running stream', async () => {
        chatService.cancelStream.mockRejectedValueOnce(Object.assign(new Error('403'), {status: 403}));
        let resolveChatStream;

        chatService.chatStream.mockImplementation((payload, chatId, chunkOptions) => {
            emitInit(chunkOptions);

            return new Promise((resolve) => {
                resolveChatStream = resolve;
            });
        });

        const {result} = renderHook(() => useChatStream(options));

        act(() => {
            result.current.handleInputChange({target: {value: 'tell me about kafka'}});
        });

        act(() => {
            void result.current.handleSubmit();
        });

        await waitFor(() => expect(result.current.streamActive).toBe(true));

        await act(async () => {
            await result.current.stopChat();
        });

        expect(toast.error).toHaveBeenCalledTimes(1);
        expect(options.setChatHistory).not.toHaveBeenCalledWith(expect.any(Function));
        expect(streamService.handleStreamError).not.toHaveBeenCalled();

        /*
         * The turn is still genuinely running — the failed POST never reached the server, so the
         * user must get the Stop control (and normal chunk handling) back to try again.
         */
        expect(result.current.streamActive).toBe(true);

        resolveChatStream();
        await act(async () => {});
    });

    it('lets a retry after a failed cancel actually send a second request', async () => {
        chatService.cancelStream.mockRejectedValueOnce(Object.assign(new Error('network'), {}));
        let resolveChatStream;

        chatService.chatStream.mockImplementation((payload, chatId, chunkOptions) => {
            emitInit(chunkOptions);

            return new Promise((resolve) => {
                resolveChatStream = resolve;
            });
        });

        const {result} = renderHook(() => useChatStream(options));

        act(() => {
            result.current.handleInputChange({target: {value: 'tell me about kafka'}});
        });

        act(() => {
            void result.current.handleSubmit();
        });

        await waitFor(() => expect(result.current.streamActive).toBe(true));

        await act(async () => {
            await result.current.stopChat();
        });

        expect(result.current.streamActive).toBe(true);

        await act(async () => {
            await result.current.stopChat();
        });

        expect(chatService.cancelStream).toHaveBeenCalledTimes(2);

        resolveChatStream();
        await act(async () => {});
    });

    it('does not resurrect Stop for a turn that finished before the failed cancel resolved', async () => {
        let rejectCancel;
        chatService.cancelStream.mockImplementationOnce(() => new Promise((_resolve, reject) => {
            rejectCancel = reject;
        }));
        let resolveChatStream;

        chatService.chatStream.mockImplementation((payload, chatId, chunkOptions) => {
            emitInit(chunkOptions);

            return new Promise((resolve) => {
                resolveChatStream = resolve;
            });
        });

        const {result} = renderHook(() => useChatStream(options));

        act(() => {
            result.current.handleInputChange({target: {value: 'tell me about kafka'}});
        });

        act(() => {
            void result.current.handleSubmit();
        });

        await waitFor(() => expect(result.current.streamActive).toBe(true));

        let stopPromise;
        act(() => {
            stopPromise = result.current.stopChat();
        });

        /* The turn ends normally while the cancel request is still in flight. */
        await act(async () => {
            resolveChatStream();
        });

        rejectCancel(Object.assign(new Error('network'), {}));
        await act(async () => {
            await stopPromise;
        });

        expect(result.current.streamActive).toBe(false);
    });
});

describe('a send rejected before the run starts', () => {
    let options;
    let setChatHistory;
    let chatInputRef;

    function rejectedOpen(status, code) {
        return new ApiError({message: `Streaming failed: ${status}`, status, method: 'POST', uri: '/streaming/chats/users/user-1', code});
    }

    async function submitWith(result, messageText) {
        act(() => {
            result.current.handleInputChange({target: {value: messageText}});
        });

        await act(async () => {
            await result.current.handleSubmit();
        });
    }

    beforeEach(() => {
        setChatHistory = vi.fn();
        chatInputRef = {current: {style: {height: '20px'}, focus: vi.fn()}};
        useSharedData.mockReturnValue({chatInputRef});

        options = {
            chatId: null,
            chatHistory: [{type: 'ASSISTANT', text: 'welcome', _key: '1', ephemeral: true}],
            setChatHistory,
            appendToLastAIMessage: vi.fn(),
            appendNotificationToLastAIMessage: vi.fn(),
            updateSeededNotificationText: vi.fn(),
            stopStreamingLastAIMessage: vi.fn(),
            finalizeLastAIMessage: vi.fn(),
            ensureChatIdFromResponse: vi.fn(),
            adoptMessageIdForLastUserMessage: vi.fn(),
            appendErrorMessage: vi.fn(),
            activeElicitation: null,
            setActiveElicitation: vi.fn(),
            setElicitationSubmitting: vi.fn(),
            setElicitationValues: vi.fn(),
            getSelectedCommandRef: {current: null},
            attachmentTray: makeAttachmentTray(),
            pendingModel: 'gone-model',
            rejectPendingModel: vi.fn(),
            clearModelNotice: vi.fn(),
        };
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    it('restores the composer and reopens the picker when the picked model is unknown', async () => {
        const settledEntries = [readyEntry()];
        options.attachmentTray = makeAttachmentTray({commitCaptions: vi.fn().mockResolvedValue(settledEntries)});
        chatService.chatStream.mockRejectedValueOnce(rejectedOpen(400, 'UNKNOWN_MODEL'));

        const {result} = renderHook(() => useChatStream(options));
        await submitWith(result, 'hello there');

        const restoredHistory = setChatHistory.mock.calls[setChatHistory.mock.calls.length - 1][0];
        expect(restoredHistory).toEqual([]);
        expect(result.current.inputValue).toBe('hello there');
        expect(options.attachmentTray.restoreTray).toHaveBeenCalledWith(settledEntries);
        expect(options.attachmentTray.clearTray).not.toHaveBeenCalled();
        expect(options.appendErrorMessage).toHaveBeenCalledWith('The model you picked is no longer available. Pick another and send again.');
        expect(options.rejectPendingModel).toHaveBeenCalledTimes(1);
        expect(streamService.handleStreamError).not.toHaveBeenCalled();
    });

    it('restores the composer and keeps the pick when the model list cannot be checked', async () => {
        chatService.chatStream.mockRejectedValueOnce(rejectedOpen(503, 'MODEL_LIST_UNAVAILABLE'));

        const {result} = renderHook(() => useChatStream(options));
        await submitWith(result, 'hello there');

        expect(result.current.inputValue).toBe('hello there');
        expect(options.appendErrorMessage).toHaveBeenCalledWith('The model list could not be checked, so your message was not sent. Please try again.');
        expect(options.rejectPendingModel).not.toHaveBeenCalled();
        expect(options.attachmentTray.restoreTray).not.toHaveBeenCalled();
        expect(streamService.handleStreamError).not.toHaveBeenCalled();
    });

    it('restores the composer for any other client error before the run starts', async () => {
        options.chatId = 'chat-1';
        options.getSelectedCommandRef = {current: vi.fn(() => 'summarize')};
        chatService.chatStream.mockRejectedValueOnce(rejectedOpen(400));

        const {result} = renderHook(() => useChatStream(options));
        await submitWith(result, 'hello there');

        expect(result.current.inputValue).toBe('hello there');
        expect(options.appendErrorMessage).toHaveBeenCalledWith(expect.stringContaining('re-select the command'));
        expect(options.rejectPendingModel).not.toHaveBeenCalled();
        expect(streamService.handleStreamError).not.toHaveBeenCalled();
    });

    it('restores the composer and explains a missing model key', async () => {
        options.chatId = 'chat-1';
        chatService.chatStream.mockRejectedValueOnce(rejectedOpen(403, 'LLM_KEY_MISSING'));

        const {result} = renderHook(() => useChatStream(options));
        await submitWith(result, 'hello there');

        expect(result.current.inputValue).toBe('hello there');
        expect(options.appendErrorMessage).toHaveBeenCalledWith(NO_MODEL_ACCESS_MESSAGE);
        expect(options.rejectPendingModel).not.toHaveBeenCalled();
        expect(streamService.handleStreamError).not.toHaveBeenCalled();
    });

    it('keeps the generic copy for a bodyless 403', async () => {
        options.chatId = 'chat-1';
        chatService.chatStream.mockRejectedValueOnce(rejectedOpen(403));

        const {result} = renderHook(() => useChatStream(options));
        await submitWith(result, 'hello there');

        expect(result.current.inputValue).toBe('hello there');
        expect(options.appendErrorMessage).toHaveBeenCalledWith('Your message could not be sent. Your text has been restored — please try again.');
    });

    it('restores the composer with the generic copy for a 400 without a code', async () => {
        options.chatId = 'chat-1';
        chatService.chatStream.mockRejectedValueOnce(rejectedOpen(400));

        const {result} = renderHook(() => useChatStream(options));
        await submitWith(result, 'hello there');

        expect(result.current.inputValue).toBe('hello there');
        expect(options.appendErrorMessage).toHaveBeenCalledWith('Your message could not be sent. Your text has been restored — please try again.');
        expect(options.rejectPendingModel).not.toHaveBeenCalled();
        expect(streamService.handleStreamError).not.toHaveBeenCalled();
    });

    it('leaves a server failure to the generic stream error path', async () => {
        chatService.chatStream.mockRejectedValueOnce(rejectedOpen(500));

        const {result} = renderHook(() => useChatStream(options));
        await submitWith(result, 'hello there');

        expect(streamService.handleStreamError).toHaveBeenCalledTimes(1);
        expect(result.current.inputValue).toBe('');
    });

    it('leaves a client error after the run started to the generic stream error path', async () => {
        chatService.chatStream.mockImplementationOnce(async (payload, chatId, chunkOptions) => {
            chunkOptions.onChunk(runStartedFrame());
            throw rejectedOpen(400, 'UNKNOWN_MODEL');
        });

        const {result} = renderHook(() => useChatStream(options));
        await submitWith(result, 'hello there');

        expect(streamService.handleStreamError).toHaveBeenCalledTimes(1);
        expect(options.rejectPendingModel).not.toHaveBeenCalled();
    });
});

describe('releasing the stream while the page is hidden', () => {
    let options;
    let notifyPageHidden;
    let notifyPageResumed;

    function hangingStreamAfter(frames) {
        let capturedSignal = null;

        chatService.chatStream.mockImplementationOnce((payload, chatId, chunkOptions) => {
            capturedSignal = chunkOptions.signal;
            frames.forEach((frame) => chunkOptions.onChunk(frame));

            return new Promise((_resolve, reject) => {
                chunkOptions.signal.addEventListener('abort', () => {
                    reject(Object.assign(new Error('aborted'), {name: 'AbortError'}));
                });
            });
        });

        return () => capturedSignal;
    }

    async function submitTurn(result) {
        act(() => {
            result.current.handleInputChange({target: {value: 'a long question'}});
        });

        await act(async () => {
            void result.current.handleSubmit();
        });
    }

    function hidePage() {
        isPageHidden.mockReturnValue(true);

        act(() => {
            notifyPageHidden?.();
        });
    }

    function resumePage() {
        isPageHidden.mockReturnValue(false);

        act(() => {
            notifyPageResumed?.();
        });
    }

    async function advanceBy(milliseconds) {
        await act(async () => {
            await vi.advanceTimersByTimeAsync(milliseconds);
        });
    }

    beforeEach(() => {
        vi.useFakeTimers();
        useSharedData.mockReturnValue({chatInputRef: {current: {style: {height: '20px'}, focus: vi.fn()}}});

        notifyPageHidden = null;
        notifyPageResumed = null;
        isPageHidden.mockReturnValue(false);
        observePageHidden.mockImplementation((callback) => {
            notifyPageHidden = callback;

            return () => {
                notifyPageHidden = null;
            };
        });
        observePageResumed.mockImplementation((callback) => {
            notifyPageResumed = callback;

            return () => {};
        });
        chatService.findChatDetails.mockResolvedValue({chatMessages: []});
        chatService.chatStreamResume.mockResolvedValue('unavailable');

        options = {
            chatId: null,
            chatHistory: [],
            setChatHistory: vi.fn(),
            appendToLastAIMessage: vi.fn(),
            appendNotificationToLastAIMessage: vi.fn(),
            updateSeededNotificationText: vi.fn(),
            stopStreamingLastAIMessage: vi.fn(),
            reloadChatHistory: vi.fn().mockResolvedValue(undefined),
            finalizeLastAIMessage: vi.fn(),
            ensureChatIdFromResponse: vi.fn(),
            adoptMessageIdForLastUserMessage: vi.fn(),
            appendErrorMessage: vi.fn(),
            activeElicitation: null,
            setActiveElicitation: vi.fn(),
            setElicitationSubmitting: vi.fn(),
            setElicitationValues: vi.fn(),
            getSelectedCommandRef: {current: null},
            attachmentTray: makeAttachmentTray(),
        };
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.clearAllMocks();
        observePageResumed.mockImplementation(() => () => {});
    });

    it('lets go of the stream after five hidden seconds and recovers it', async () => {
        const readSignal = hangingStreamAfter([runStartedFrame()]);
        const {result} = renderHook(() => useChatStream(options));

        await submitTurn(result);
        hidePage();
        await advanceBy(4999);

        expect(readSignal().aborted).toBe(false);

        await advanceBy(1);

        expect(readSignal().aborted).toBe(true);
        expect(result.current.recovering).toBe(true);
        expect(options.attachmentTray.clearTray).toHaveBeenCalled();
        expect(options.appendErrorMessage).not.toHaveBeenCalled();
    });

    it('also releases when the page was already hidden as the run started', async () => {
        isPageHidden.mockReturnValue(true);
        const readSignal = hangingStreamAfter([runStartedFrame()]);
        const {result} = renderHook(() => useChatStream(options));

        await submitTurn(result);
        await advanceBy(5000);

        expect(readSignal().aborted).toBe(true);
        expect(result.current.recovering).toBe(true);
    });

    it('keeps the stream when the page comes back within five seconds', async () => {
        const readSignal = hangingStreamAfter([runStartedFrame()]);
        const {result} = renderHook(() => useChatStream(options));

        await submitTurn(result);
        hidePage();
        await advanceBy(3000);
        resumePage();
        await advanceBy(5000);

        expect(readSignal().aborted).toBe(false);
        expect(result.current.recovering).toBe(false);
    });

    it('never releases before RUN_STARTED', async () => {
        const readSignal = hangingStreamAfter([]);
        const {result} = renderHook(() => useChatStream(options));

        await submitTurn(result);
        hidePage();
        await advanceBy(10000);

        expect(readSignal().aborted).toBe(false);
        expect(result.current.recovering).toBe(false);
    });

    it('does not recover a stream the user aborted', async () => {
        const readSignal = hangingStreamAfter([runStartedFrame()]);
        const {result} = renderHook(() => useChatStream(options));

        await submitTurn(result);
        hidePage();

        await act(async () => {
            result.current.abortActiveStream();
        });
        await advanceBy(5000);

        expect(readSignal().aborted).toBe(true);
        expect(result.current.recovering).toBe(false);
        expect(chatService.chatStreamResume).not.toHaveBeenCalled();
    });
});

describe('attaching to a turn already in flight', () => {
    let options;

    function frame(event, fields = {}, id) {
        return {event, ...(id ? {id} : {}), data: JSON.stringify({type: event, ...fields})};
    }

    function chatAwaitingReply(extraMessages = []) {
        return {
            chatMessages: [
                {id: 'user-0', messageType: 'USER', message: 'earlier question'},
                {id: 'ai-0', messageType: 'ASSISTANT', message: 'earlier answer'},
                {id: 'user-1', messageType: 'USER', message: 'draw a lighthouse'},
                ...extraMessages,
            ],
        };
    }

    function routedEvents() {
        return chatService.handleStreamChunk.mock.calls.map(([rawEvent]) => rawEvent);
    }

    beforeEach(() => {
        useSharedData.mockReturnValue({chatInputRef: {current: null}});
        isPageHidden.mockReturnValue(false);
        observePageHidden.mockImplementation(() => () => {});
        chatService.findChatDetails.mockResolvedValue({chatMessages: []});
        chatService.chatStreamResume.mockResolvedValue('unavailable');
        activeTurnRegistry.forget('chat-1');

        options = {
            chatId: 'chat-1',
            chatHistory: [],
            setChatHistory: vi.fn(),
            appendToLastAIMessage: vi.fn(),
            appendNotificationToLastAIMessage: vi.fn(),
            updateSeededNotificationText: vi.fn(),
            stopStreamingLastAIMessage: vi.fn(),
            reloadChatHistory: vi.fn().mockResolvedValue(undefined),
            finalizeLastAIMessage: vi.fn(),
            ensureChatIdFromResponse: vi.fn(),
            adoptMessageIdForLastUserMessage: vi.fn(),
            appendErrorMessage: vi.fn(),
            activeElicitation: null,
            setActiveElicitation: vi.fn(),
            setElicitationSubmitting: vi.fn(),
            setElicitationValues: vi.fn(),
            getSelectedCommandRef: {current: null},
            attachmentTray: makeAttachmentTray(),
        };
    });

    afterEach(() => {
        activeTurnRegistry.forget('chat-1');
        vi.clearAllMocks();
    });

    it('resumes a turn the server is still running and shows it in a streaming bubble', async () => {
        chatService.chatStreamResume.mockImplementation(async (chatId, lastEventId, {onChunk}) => {
            onChunk(frame('RUN_STARTED', {threadId: 'chat-1', input: {messages: [{id: 'user-1', role: 'user'}]}}, '20-0'));
            onChunk(frame('TEXT_MESSAGE_CONTENT', {delta: 'Here it is'}, '21-0'));
            onChunk(frame('RUN_FINISHED', {threadId: 'chat-1', result: {id: 'chat-1'}}, '22-0'));

            return 'streamed';
        });

        const {result} = renderHook(() => useChatStream(options));

        act(() => {
            result.current.attachIfInFlight('chat-1', chatAwaitingReply());
        });

        expect(result.current.turnInProgress).toBe(true);

        await waitFor(() => {
            expect(result.current.turnInProgress).toBe(false);
        });

        expect(chatService.chatStreamResume.mock.calls[0][0]).toBe('chat-1');
        expect(chatService.chatStreamResume.mock.calls[0][1]).toBeNull();

        const appendPlaceholder = options.setChatHistory.mock.calls[0][0];
        const historyWithPlaceholder = appendPlaceholder([{type: 'USER', text: 'draw a lighthouse', _key: 'user-1'}]);
        expect(historyWithPlaceholder[1]).toMatchObject({type: 'ASSISTANT', text: '', isStreaming: true});

        expect(routedEvents().map((rawEvent) => rawEvent.event)).toEqual(['RUN_STARTED', 'TEXT_MESSAGE_CONTENT', 'RUN_FINISHED']);
    });

    it('skips the frames of an earlier turn still in the buffer', async () => {
        chatService.chatStreamResume.mockImplementation(async (chatId, lastEventId, {onChunk}) => {
            onChunk(frame('RUN_STARTED', {threadId: 'chat-1', input: {messages: [{id: 'user-0', role: 'user'}]}}, '10-0'));
            onChunk(frame('TEXT_MESSAGE_CONTENT', {delta: 'earlier answer'}, '11-0'));
            onChunk(frame('RUN_FINISHED', {threadId: 'chat-1', result: {id: 'chat-1'}}, '12-0'));
            onChunk(frame('RUN_STARTED', {threadId: 'chat-1', input: {messages: [{id: 'user-1', role: 'user'}]}}, '20-0'));
            onChunk(frame('TEXT_MESSAGE_CONTENT', {delta: 'Here it is'}, '21-0'));
            onChunk(frame('RUN_FINISHED', {threadId: 'chat-1', result: {id: 'chat-1'}}, '22-0'));

            return 'streamed';
        });

        const {result} = renderHook(() => useChatStream(options));

        act(() => {
            result.current.attachIfInFlight('chat-1', chatAwaitingReply());
        });

        await waitFor(() => {
            expect(result.current.turnInProgress).toBe(false);
        });

        expect(routedEvents().map((rawEvent) => rawEvent.id)).toEqual(['20-0', '21-0', '22-0']);
    });

    it('resumes from the run start this tab saw, when it has one', async () => {
        activeTurnRegistry.remember('chat-1', {runStartedEventId: '20-0', userMessageId: 'user-1'});
        chatService.chatStreamResume.mockImplementation(async (chatId, lastEventId, {onChunk}) => {
            onChunk(frame('TEXT_MESSAGE_CONTENT', {delta: 'Here it is'}, '21-0'));
            onChunk(frame('RUN_FINISHED', {threadId: 'chat-1', result: {id: 'chat-1'}}, '22-0'));

            return 'streamed';
        });

        const {result} = renderHook(() => useChatStream(options));

        act(() => {
            result.current.attachIfInFlight('chat-1', chatAwaitingReply());
        });

        await waitFor(() => {
            expect(result.current.turnInProgress).toBe(false);
        });

        expect(chatService.chatStreamResume.mock.calls[0][1]).toBe('20-0');
        expect(routedEvents().map((rawEvent) => rawEvent.id)).toEqual(['21-0', '22-0']);
        expect(activeTurnRegistry.read('chat-1')).toBeNull();
    });

    it('leaves a chat whose last turn has settled alone', () => {
        const {result} = renderHook(() => useChatStream(options));

        act(() => {
            result.current.attachIfInFlight('chat-1', {
                chatMessages: [
                    {id: 'user-1', messageType: 'USER', message: 'draw a lighthouse'},
                    {id: 'ai-1', messageType: 'ASSISTANT', message: '', generatedImages: [{imageId: 'image-1'}]},
                ],
            });
        });

        expect(chatService.chatStreamResume).not.toHaveBeenCalled();
        expect(options.setChatHistory).not.toHaveBeenCalled();
        expect(result.current.turnInProgress).toBe(false);
    });

    it('does not reopen a question that was already answered', async () => {
        chatService.chatStreamResume.mockImplementation(async (chatId, lastEventId, {onChunk}) => {
            onChunk(frame('RUN_STARTED', {threadId: 'chat-1', input: {messages: [{id: 'user-1', role: 'user'}]}}, '20-0'));
            onChunk(frame('TOOL_CALL_ARGS', {toolCallId: 'elicitation-1', delta: JSON.stringify({elicitationId: 'elicitation-1'})}, '21-0'));
            onChunk(frame('TEXT_MESSAGE_CONTENT', {delta: 'Assigned.'}, '23-0'));
            onChunk(frame('RUN_FINISHED', {threadId: 'chat-1', result: {id: 'chat-1'}}, '24-0'));

            return 'streamed';
        });

        const {result} = renderHook(() => useChatStream(options));

        act(() => {
            result.current.attachIfInFlight('chat-1', chatAwaitingReply([
                {id: 'system-1', messageType: 'SYSTEM', message: 'Pick an assignee', elicitationId: 'elicitation-1', elicitationResponse: {action: 'accept'}},
            ]));
        });

        await waitFor(() => {
            expect(result.current.turnInProgress).toBe(false);
        });

        expect(routedEvents().map((rawEvent) => rawEvent.event)).toEqual(['RUN_STARTED', 'TEXT_MESSAGE_CONTENT', 'RUN_FINISHED']);
    });

    it('brings back the card of a question that is still unanswered, without showing its turn twice', async () => {
        chatService.chatStreamResume.mockImplementation(async (chatId, lastEventId, {onChunk}) => {
            onChunk(frame('RUN_STARTED', {threadId: 'chat-1', input: {messages: [{id: 'user-1', role: 'user'}]}}, '20-0'));
            onChunk(frame('TEXT_MESSAGE_CONTENT', {delta: 'I can sculpt this.'}, '21-0'));
            onChunk(frame('TOOL_CALL_ARGS', {toolCallId: 'elicitation-1', delta: JSON.stringify({elicitationId: 'elicitation-1'})}, '22-0'));

            return new Promise(() => {});
        });

        const {result} = renderHook(() => useChatStream(options));

        act(() => {
            result.current.attachIfInFlight('chat-1', chatAwaitingReply([
                {id: 'ai-1', messageType: 'ASSISTANT', message: 'I can sculpt this.'},
                {id: 'system-1', messageType: 'SYSTEM', message: 'Make this 3D model?', elicitationId: 'elicitation-1', elicitationResponse: null},
            ]));
        });

        await waitFor(() => {
            expect(routedEvents().map((rawEvent) => rawEvent.event)).toEqual(['RUN_STARTED', 'TEXT_MESSAGE_CONTENT', 'TOOL_CALL_ARGS']);
        });

        const attach = options.setChatHistory.mock.calls[0][0];
        const historyAfterAttach = attach([
            {type: 'ASSISTANT', text: 'earlier answer', messageId: 'ai-0'},
            {type: 'USER', text: 'draw a lighthouse', messageId: 'user-1'},
            {type: 'ASSISTANT', text: 'I can sculpt this.', messageId: 'ai-1'},
            {type: 'SYSTEM', text: 'Make this 3D model?', messageId: 'system-1'},
        ]);

        expect(historyAfterAttach.map((message) => message.text)).toEqual(['earlier answer', 'draw a lighthouse', '']);
    });

    it('does not attach to a chat whose own turn this tab is already streaming', async () => {
        const readSignal = hangingStreamUntilAborted();
        const {result} = renderHook(() => useChatStream(options));

        act(() => {
            result.current.setInputValue('draw a lighthouse');
        });

        act(() => {
            void result.current.handleSubmit();
        });

        await waitFor(() => expect(readSignal()).not.toBeNull());

        act(() => {
            result.current.attachIfInFlight('chat-1', chatAwaitingReply());
        });

        expect(chatService.chatStreamResume).not.toHaveBeenCalled();

        act(() => {
            result.current.abortActiveStream();
        });

        await waitFor(() => expect(result.current.loading).toBe(false));
    });

    it('stays quiet when the server no longer holds the turn', async () => {
        chatService.chatStreamResume.mockResolvedValue('unavailable');

        const {result} = renderHook(() => useChatStream(options));

        act(() => {
            result.current.attachIfInFlight('chat-1', chatAwaitingReply());
        });

        await waitFor(() => {
            expect(result.current.turnInProgress).toBe(false);
        });

        expect(options.reloadChatHistory).toHaveBeenCalled();
        expect(chatService.findChatDetails).toHaveBeenCalledTimes(1);
        expect(result.current.recoveryFailed).toBe(false);
        expect(options.appendErrorMessage).not.toHaveBeenCalled();
    });

    it('keeps Stop available on an attached turn when the cancel request fails', async () => {
        chatService.chatStreamResume.mockImplementation(() => new Promise(() => {}));
        chatService.cancelStream.mockRejectedValueOnce(new Error('network'));
        const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

        const {result} = renderHook(() => useChatStream(options));

        act(() => {
            result.current.attachIfInFlight('chat-1', chatAwaitingReply());
        });

        await waitFor(() => expect(result.current.streamActive).toBe(true));

        await act(async () => {
            await result.current.stopChat();
        });

        expect(chatService.cancelStream).toHaveBeenCalledWith('chat-1');
        expect(result.current.streamActive).toBe(true);

        chatService.cancelStream.mockResolvedValueOnce(null);

        await act(async () => {
            await result.current.stopChat();
        });

        expect(chatService.cancelStream).toHaveBeenCalledTimes(2);
        consoleErrorSpy.mockRestore();
    });

    it('remembers the run start of its own turn until the turn ends', async () => {
        let capturedChunkOptions = null;
        let finishStream = null;

        chatService.chatStream.mockImplementationOnce((payload, chatId, chunkOptions) => {
            capturedChunkOptions = chunkOptions;

            return new Promise((resolve) => {
                finishStream = resolve;
            });
        });

        const {result} = renderHook(() => useChatStream(options));

        act(() => {
            result.current.setInputValue('draw a lighthouse');
        });

        let submitPromise = null;

        act(() => {
            submitPromise = result.current.handleSubmit();
        });

        await waitFor(() => expect(capturedChunkOptions).not.toBeNull());

        act(() => {
            capturedChunkOptions.onChunk(runStartedFrame({userMessageId: 'user-1', id: '20-0'}));
        });

        expect(activeTurnRegistry.read('chat-1')).toMatchObject({runStartedEventId: '20-0', userMessageId: 'user-1'});

        await act(async () => {
            capturedChunkOptions.onChunk(runFinishedFrame());
            finishStream();
            await submitPromise;
        });

        expect(activeTurnRegistry.read('chat-1')).toBeNull();
    });
});

/*
 * A feud prompt keeps the run open, but the player may type the answer instead. The typed text
 * must never go into the open run: the prompt is declined, the run is allowed to end, and only
 * then does the text go out as a turn of its own.
 */
describe('typing while a dismissible prompt is open', () => {
    const FEUD_PROMPT = {
        elicitationId: 'elicit-buzz',
        chatId: 'chat-1',
        message: 'Face-off: who buzzed in first?',
        requestedSchema: {type: 'object', properties: {answer: {type: 'string'}}},
        _meta: {'solesonic/elicitation': 'feud', 'feud/prompt': 'buzz_in'},
    };

    const MCP_PROMPT = {
        elicitationId: 'elicit-mcp',
        chatId: 'chat-1',
        message: 'Confirm?',
        requestedSchema: {properties: {}},
    };

    let options;

    beforeEach(() => {
        useSharedData.mockReturnValue({chatInputRef: {current: {style: {height: '20px'}, focus: vi.fn()}}});

        /* Earlier blocks leave implementations behind that clearAllMocks does not undo. */
        chatService.chatStream.mockReset().mockResolvedValue(undefined);
        chatService.chatStreamResume.mockReset().mockResolvedValue('unavailable');
        chatService.findChatDetails.mockReset().mockResolvedValue({chatMessages: []});
        streamService.isTransientStreamDisconnect.mockReset().mockReturnValue(false);
        isPageHidden.mockReset().mockReturnValue(false);
        observePageHidden.mockReset().mockReturnValue(() => {});
        observePageResumed.mockReset().mockReturnValue(() => {});

        options = {
            chatId: 'chat-1',
            chatHistory: [{type: 'USER', text: 'new game Alex vs Sam', _key: 'user-1'}],
            setChatHistory: vi.fn(),
            appendToLastAIMessage: vi.fn(),
            appendNotificationToLastAIMessage: vi.fn(),
            updateSeededNotificationText: vi.fn(),
            stopStreamingLastAIMessage: vi.fn(),
            finalizeLastAIMessage: vi.fn(),
            ensureChatIdFromResponse: vi.fn(),
            appendErrorMessage: vi.fn(),
            activeElicitation: null,
            setActiveElicitation: vi.fn(),
            setElicitationSubmitting: vi.fn(),
            setElicitationValues: vi.fn(),
            getSelectedCommandRef: {current: null},
        };
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.clearAllMocks();
    });

    function holdRunOpen() {
        const run = {onChunk: null, finish: null};

        chatService.chatStream.mockImplementationOnce((payload, chatId, chunkOptions) => {
            run.onChunk = chunkOptions.onChunk;

            return new Promise((resolve) => {
                run.finish = resolve;
            });
        });

        return run;
    }

    async function startTurnThatRaisesPrompt(elicitation) {
        const run = holdRunOpen();
        const hook = renderHook((hookOptions) => useChatStream(hookOptions), {initialProps: options});

        act(() => {
            hook.result.current.setInputValue('new game Alex vs Sam');
        });

        act(() => {
            void hook.result.current.handleSubmit();
        });

        await waitFor(() => expect(run.onChunk).not.toBeNull());

        act(() => {
            run.onChunk(runStartedFrame());
        });

        options = {...options, activeElicitation: elicitation};
        hook.rerender(options);

        act(() => {
            hook.result.current.setInputValue('Sam: toothbrush');
        });

        return {...hook, run};
    }

    it('declines the prompt, waits for the run to end, then sends the text as one new turn', async () => {
        const {result, rerender, run} = await startTurnThatRaisesPrompt(FEUD_PROMPT);
        const dismissElicitation = vi.fn().mockResolvedValue(true);

        let typedSubmit = null;
        act(() => {
            typedSubmit = result.current.handleSubmit({dismissElicitation});
        });

        await waitFor(() => expect(dismissElicitation).toHaveBeenCalledTimes(1));
        await act(async () => {
            await Promise.resolve();
        });
        expect(chatService.chatStream).toHaveBeenCalledTimes(1);

        const typedInsteadBubble = {type: 'SYSTEM', text: FEUD_PROMPT.message, elicitationResponse: 'Typed instead', _key: 'elicitation-1'};
        options = {...options, activeElicitation: null, chatHistory: [...options.chatHistory, typedInsteadBubble]};
        rerender(options);

        let typedSubmitResult = null;
        await act(async () => {
            run.onChunk(runFinishedFrame());
            run.finish();
        });
        await act(async () => {
            typedSubmitResult = await typedSubmit;
        });

        expect(typedSubmitResult).toBe(true);
        expect(chatService.chatStream).toHaveBeenCalledTimes(2);
        expect(chatService.chatStream.mock.calls[1][0]).toEqual({chatMessage: 'Sam: toothbrush'});

        const historyForTypedTurn = options.setChatHistory.mock.calls.at(-1)[0];
        expect(historyForTypedTurn.map((message) => message._key)).toEqual(['user-1', 'elicitation-1', expect.any(String), expect.any(String)]);
        expect(historyForTypedTurn.at(-2)).toMatchObject({type: 'USER', text: 'Sam: toothbrush'});
    });

    it('queues the text behind a prompt that cannot be dismissed, and sends it once the run ends', async () => {
        const {result, run} = await startTurnThatRaisesPrompt(MCP_PROMPT);
        const dismissElicitation = vi.fn().mockResolvedValue(true);
        holdRunOpen();

        let submitted = null;
        await act(async () => {
            submitted = await result.current.handleSubmit({dismissElicitation});
        });

        expect(submitted).toBe(true);
        expect(dismissElicitation).not.toHaveBeenCalled();
        expect(result.current.queuedMessage.text).toBe('Sam: toothbrush');
        expect(chatService.chatStream).toHaveBeenCalledTimes(1);

        await act(async () => {
            run.onChunk(runFinishedFrame());
            run.finish();
        });

        await waitFor(() => expect(chatService.chatStream).toHaveBeenCalledTimes(2));
        expect(chatService.chatStream.mock.calls[1][0].chatMessage).toBe('Sam: toothbrush');
    });

    async function startPlainTurn() {
        const run = holdRunOpen();
        const hook = renderHook((hookOptions) => useChatStream(hookOptions), {initialProps: options});

        act(() => {
            hook.result.current.setInputValue('first question');
        });

        act(() => {
            void hook.result.current.handleSubmit();
        });

        await waitFor(() => expect(run.onChunk).not.toBeNull());

        act(() => {
            run.onChunk(runStartedFrame());
        });

        return {...hook, run};
    }

    async function queueText(result, text) {
        act(() => {
            result.current.setInputValue(text);
        });

        let queued = null;
        await act(async () => {
            queued = await result.current.handleSubmit();
        });

        return queued;
    }

    it('queues a message typed while a reply runs and sends it when the reply ends', async () => {
        const {result, run} = await startPlainTurn();
        holdRunOpen();

        expect(await queueText(result, 'follow-up')).toBe(true);
        expect(result.current.queuedMessage.text).toBe('follow-up');
        expect(result.current.inputValue).toBe('');
        expect(chatService.chatStream).toHaveBeenCalledTimes(1);

        await act(async () => {
            run.onChunk(runFinishedFrame());
            run.finish();
        });

        await waitFor(() => expect(chatService.chatStream).toHaveBeenCalledTimes(2));
        expect(chatService.chatStream.mock.calls[1][0].chatMessage).toBe('follow-up');
        expect(result.current.queuedMessage).toBeNull();
    });

    it('holds only one queued message and leaves the second in the box', async () => {
        const {result, run} = await startPlainTurn();

        await queueText(result, 'follow-up');

        expect(await queueText(result, 'another one')).toBe(false);
        expect(result.current.queuedMessage.text).toBe('follow-up');
        expect(result.current.inputValue).toBe('another one');

        await act(async () => {
            result.current.unqueueMessage();
            run.onChunk(runFinishedFrame());
            run.finish();
        });
    });

    it('puts the queued text back in the box and sends nothing when the reply is stopped', async () => {
        const {result, run} = await startPlainTurn();

        await queueText(result, 'follow-up');

        act(() => {
            result.current.setInputValue('draft');
        });

        await act(async () => {
            await result.current.stopChat();
        });

        expect(result.current.queuedMessage).toBeNull();
        expect(result.current.inputValue).toBe('follow-up\n\ndraft');

        await act(async () => {
            run.onChunk(runFinishedFrame());
            run.finish();
        });

        expect(chatService.chatStream).toHaveBeenCalledTimes(1);
    });

    it('puts the text back for editing when the queued message is removed', async () => {
        const {result, run} = await startPlainTurn();

        await queueText(result, 'follow-up');

        act(() => {
            result.current.unqueueMessage();
        });

        expect(result.current.queuedMessage).toBeNull();
        expect(result.current.inputValue).toBe('follow-up');

        await act(async () => {
            run.onChunk(runFinishedFrame());
            run.finish();
        });

        expect(chatService.chatStream).toHaveBeenCalledTimes(1);
    });

    it('sends nothing and keeps the text when the run does not end after the decline', async () => {
        const {result, run} = await startTurnThatRaisesPrompt(FEUD_PROMPT);
        vi.useFakeTimers({shouldAdvanceTime: true});
        const dismissElicitation = vi.fn().mockResolvedValue(true);

        let typedSubmit = null;
        act(() => {
            typedSubmit = result.current.handleSubmit({dismissElicitation});
        });

        let typedSubmitResult = null;
        await act(async () => {
            await vi.advanceTimersByTimeAsync(10000);
            typedSubmitResult = await typedSubmit;
        });

        expect(typedSubmitResult).toBe(false);
        expect(chatService.chatStream).toHaveBeenCalledTimes(1);
        expect(options.appendErrorMessage).toHaveBeenCalledWith('Your message could not be sent. Your text has been restored — please try again.');
        expect(result.current.inputValue).toBe('Sam: toothbrush');

        await act(async () => {
            run.onChunk(runFinishedFrame());
            run.finish();
        });
    });

    it('sends nothing when the decline itself fails', async () => {
        const {result, run} = await startTurnThatRaisesPrompt(FEUD_PROMPT);
        const dismissElicitation = vi.fn().mockResolvedValue(false);

        let submitted = null;
        await act(async () => {
            submitted = await result.current.handleSubmit({dismissElicitation});
        });

        expect(submitted).toBe(false);
        expect(chatService.chatStream).toHaveBeenCalledTimes(1);
        expect(result.current.inputValue).toBe('Sam: toothbrush');

        await act(async () => {
            run.onChunk(runFinishedFrame());
            run.finish();
        });
    });
});
