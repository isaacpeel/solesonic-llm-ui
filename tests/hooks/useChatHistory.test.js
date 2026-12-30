import {describe, it, expect, vi, beforeEach, afterEach} from 'vitest';
import {renderHook, waitFor} from '@testing-library/react';
import useChatHistory from '../../src/hooks/useChatHistory.js';

vi.mock('../../src/service/AuthService.js', () => ({
    default: {},
}));

vi.mock('../../src/service/ChatService.js', () => ({
    default: {
        findChatDetails: vi.fn(),
    },
}));

vi.mock('../../src/context/useSharedData.jsx', () => ({
    useSharedData: vi.fn(),
}));

import chatService from '../../src/service/ChatService.js';
import {useSharedData} from '../../src/context/useSharedData.jsx';
import {AI, ERROR, SYSTEM} from '../../src/chat/message/ChatMessage.jsx';

describe('reporting a hydrated chat', () => {
    let sharedState;

    beforeEach(() => {
        sharedState = {
            chatId: 'chat-1',
            setChatId: vi.fn(),
            chatHistory: [],
            setChatHistory: vi.fn(),
            adoptedChatIdRef: {current: null},
        };
        useSharedData.mockReturnValue(sharedState);
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    it('hands the fetched chat to onHydrated so an in-flight turn can be picked up', async () => {
        const chatDetails = {chatMessages: [{id: 'user-1', messageType: 'USER', message: 'draw a lighthouse'}]};
        chatService.findChatDetails.mockResolvedValue(chatDetails);
        const onHydrated = vi.fn();

        renderHook(() => useChatHistory({onHydrated}));

        await waitFor(() => {
            expect(onHydrated).toHaveBeenCalledWith('chat-1', chatDetails);
        });
    });

    it('does not report the chat its own stream just adopted', async () => {
        sharedState.adoptedChatIdRef.current = 'chat-1';
        const onHydrated = vi.fn();

        renderHook(() => useChatHistory({onHydrated}));

        await new Promise((resolve) => setTimeout(resolve, 20));

        expect(chatService.findChatDetails).not.toHaveBeenCalled();
        expect(onHydrated).not.toHaveBeenCalled();
    });

    it('keeps the elicitation id on an answered question', async () => {
        chatService.findChatDetails.mockResolvedValue({
            chatMessages: [
                {id: 'user-1', messageType: 'USER', message: 'assign it'},
                {id: 'system-1', messageType: 'SYSTEM', message: 'Pick an assignee', elicitationId: 'elicitation-1', elicitationResponse: {summary: 'Isaac', action: 'accept'}},
            ],
        });

        renderHook(() => useChatHistory());

        await waitFor(() => {
            expect(sharedState.setChatHistory.mock.calls.some(([argument]) => typeof argument === 'function')).toBe(true);
        });

        const mergeIntoHistory = sharedState.setChatHistory.mock.calls.find(([argument]) => typeof argument === 'function')[0];
        const mergedHistory = mergeIntoHistory([]);

        expect(mergedHistory[1].elicitationId).toBe('elicitation-1');
        expect(mergedHistory[1].elicitationResponse).toBe('Isaac');
    });
});

describe('useChatHistory', () => {
    let sharedState;

    beforeEach(() => {
        sharedState = {
            chatId: null,
            setChatId: vi.fn(),
            chatHistory: [{type: AI, text: 'existing', _key: 'existing'}],
            setChatHistory: vi.fn(),
            adoptedChatIdRef: {current: null},
        };
        useSharedData.mockReturnValue(sharedState);
        chatService.findChatDetails.mockResolvedValue({chatMessages: []});
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    it('welcome message', () => {
        sharedState.chatHistory = [];

        renderHook(() => useChatHistory());

        expect(sharedState.setChatHistory).toHaveBeenCalledTimes(1);
        const welcomeMessages = sharedState.setChatHistory.mock.calls[0][0];
        expect(welcomeMessages).toHaveLength(1);
        expect(welcomeMessages[0]).toMatchObject({
            type: AI,
            text: 'Hi! How can I assist you today?',
            ephemeral: true,
        });
    });

    it('fetch on chatId', async () => {
        sharedState.chatId = 'chat-1';
        chatService.findChatDetails.mockResolvedValue({
            chatMessages: [
                {id: 'msg-1', messageType: AI, message: 'hello', model: 'model-1'},
            ],
        });

        renderHook(() => useChatHistory());

        await waitFor(() => {
            expect(chatService.findChatDetails).toHaveBeenCalledWith('chat-1');
        });

        await waitFor(() => {
            expect(sharedState.setChatHistory).toHaveBeenCalledTimes(1);
            const setHistoryUpdater = sharedState.setChatHistory.mock.calls[0][0];
            const mergedHistory = setHistoryUpdater([]);
            expect(mergedHistory).toEqual([
                {
                    type: AI,
                    text: 'hello',
                    responseMetadata: null,
                    responseMetadataCalls: null,
                    messageId: 'msg-1',
                    attachments: [],
                    commands: [],
                    generatedImages: [],
                    generatedVideos: [],
                    generated3dModels: [],
                    pipelineRuns: [],
                    _key: 'msg-1'
                },
            ]);
        });
    });

    it('keeps the commands a persisted turn was sent with', async () => {
        sharedState.chatId = 'chat-1';
        chatService.findChatDetails.mockResolvedValue({
            chatMessages: [
                {id: 'msg-1', messageType: 'USER', message: '', commands: ['summarize']},
                {id: 'msg-2', messageType: AI, message: 'Here is the summary.', commands: ['summarize']},
            ],
        });

        renderHook(() => useChatHistory());

        await waitFor(() => {
            expect(sharedState.setChatHistory).toHaveBeenCalledTimes(1);
        });

        const mergedHistory = sharedState.setChatHistory.mock.calls[0][0]([]);
        expect(mergedHistory).toHaveLength(2);
        expect(mergedHistory[0]).toMatchObject({type: 'USER', text: '', commands: ['summarize']});
        expect(mergedHistory[1]).toMatchObject({type: AI, commands: ['summarize']});
    });

    /*
     * A url is now the main way to reach a chat that does not exist — a bookmark outliving the
     * conversation, or a shared link to someone else's. The caller is told so it can send the
     * user somewhere real; a bare log would leave them on a permanently empty transcript.
     */
    it('reports a chat that no longer exists to the caller', async () => {
        sharedState.chatId = 'chat-gone';
        chatService.findChatDetails.mockRejectedValue(
            Object.assign(new Error('Not Found'), {status: 404}),
        );

        const onChatNotFound = vi.fn();

        renderHook(() => useChatHistory({onChatNotFound}));

        await waitFor(() => expect(onChatNotFound).toHaveBeenCalledWith('chat-gone'));
    });

    /*
     * A foreign id may be refused rather than denied existence, and the two are the same event
     * to the user. Missing this would leave them on a permanently empty transcript.
     */
    it('reports a chat the server refuses the same way as a missing one', async () => {
        sharedState.chatId = 'chat-someone-elses';
        chatService.findChatDetails.mockRejectedValue(
            Object.assign(new Error('Forbidden'), {status: 403}),
        );

        const onChatNotFound = vi.fn();

        renderHook(() => useChatHistory({onChatNotFound}));

        await waitFor(() => expect(onChatNotFound).toHaveBeenCalledWith('chat-someone-elses'));
    });

    /*
     * A slow 404 for a chat the user has already navigated away from must not evict the one they
     * are now reading — that would drag them out of a live conversation and blame a stale id.
     */
    it('ignores a rejection that lands after the user has moved to another chat', async () => {
        sharedState.chatId = 'chat-gone';

        let rejectFirstLoad;
        chatService.findChatDetails.mockReturnValue(new Promise((_resolve, reject) => {
            rejectFirstLoad = reject;
        }));

        const onChatNotFound = vi.fn();

        const {rerender, unmount} = renderHook(() => useChatHistory({onChatNotFound}));

        await waitFor(() => expect(chatService.findChatDetails).toHaveBeenCalledWith('chat-gone'));

        sharedState.chatId = 'chat-open';
        chatService.findChatDetails.mockResolvedValue({chatMessages: []});
        rerender();

        rejectFirstLoad(Object.assign(new Error('Not Found'), {status: 404}));
        await Promise.resolve();

        unmount();

        expect(onChatNotFound).not.toHaveBeenCalled();
    });

    /* Anything else is a transient failure; discarding the open chat over one would be wrong. */
    it('does not report any other hydration failure as a missing chat, but does surface it inline', async () => {
        sharedState.chatId = 'chat-1';
        chatService.findChatDetails.mockRejectedValue(
            Object.assign(new Error('Server Error'), {status: 500}),
        );

        const onChatNotFound = vi.fn();
        const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

        renderHook(() => useChatHistory({onChatNotFound}));

        await waitFor(() => expect(chatService.findChatDetails).toHaveBeenCalledWith('chat-1'));

        expect(onChatNotFound).not.toHaveBeenCalled();

        await waitFor(() => {
            const lastUpdater = sharedState.setChatHistory.mock.calls.at(-1)[0];
            const updatedHistory = lastUpdater([]);
            expect(updatedHistory).toContainEqual(expect.objectContaining({
                type: ERROR,
                text: 'This conversation could not be loaded. Please try again.',
            }));
        });

        consoleErrorSpy.mockRestore();
    });

    /*
     * The callback is held in a ref rather than listed as a dependency. Hydration clears
     * `adoptedChatIdRef` on the fetching path, so an effect re-run refetches — and a caller
     * passing an inline arrow would re-run it on every single render.
     */
    it('hydrates once even when the caller passes a new callback each render', async () => {
        sharedState.chatId = 'chat-1';

        const {rerender} = renderHook(() => useChatHistory({onChatNotFound: () => {}}));

        await waitFor(() => expect(chatService.findChatDetails).toHaveBeenCalledTimes(1));

        rerender();
        rerender();

        expect(chatService.findChatDetails).toHaveBeenCalledTimes(1);
    });

    it('preserves local AI notifications when chat hydration runs', async () => {
        sharedState.chatId = 'chat-1';
        sharedState.chatHistory = [
            {type: 'USER', text: 'question', _key: 'user-1'},
            {type: AI, text: 'answer', _key: 'ai-local', notifications: ['Jira workflow started']},
        ];

        chatService.findChatDetails.mockResolvedValue({
            chatMessages: [
                {id: 'msg-1', messageType: 'USER', message: 'question'},
                {id: 'msg-2', messageType: AI, message: 'answer', model: 'model-1'},
            ],
        });

        renderHook(() => useChatHistory());

        await waitFor(() => {
            expect(sharedState.setChatHistory).toHaveBeenCalledTimes(1);
        });

        const setHistoryUpdater = sharedState.setChatHistory.mock.calls[0][0];
        const mergedHistory = setHistoryUpdater(sharedState.chatHistory);

        expect(mergedHistory).toEqual([
            {
                type: 'USER',
                text: 'question',
                responseMetadata: null,
                responseMetadataCalls: null,
                messageId: 'msg-1',
                attachments: [],
                commands: [],
                generatedImages: [],
                generatedVideos: [],
                generated3dModels: [],
                pipelineRuns: [],
                _key: 'msg-1'
            },
            {
                type: AI,
                text: 'answer',
                responseMetadata: null,
                responseMetadataCalls: null,
                messageId: 'msg-2',
                attachments: [],
                commands: [],
                generatedImages: [],
                generatedVideos: [],
                generated3dModels: [],
                pipelineRuns: [],
                _key: 'msg-2',
                notifications: ['Jira workflow started'],
            },
        ]);
    });

    it('appendToLastAIMessage', () => {
        renderHook(() => useChatHistory());
        const {result} = renderHook(() => useChatHistory());

        result.current.appendToLastAIMessage(' world');

        const updater = sharedState.setChatHistory.mock.calls.at(-1)[0];
        const updatedHistory = updater([{type: AI, text: 'hello', _key: 'ai-1'}]);
        expect(updatedHistory[0].text).toBe('hello world');
    });

    it('appendToLastAIMessage on empty history', () => {
        const {result} = renderHook(() => useChatHistory());

        result.current.appendToLastAIMessage(' world');

        const updater = sharedState.setChatHistory.mock.calls.at(-1)[0];
        const emptyHistory = [];
        const updatedHistory = updater(emptyHistory);
        expect(updatedHistory).toBe(emptyHistory);
    });

    it('finalizeLastAIMessage', () => {
        const {result} = renderHook(() => useChatHistory());

        result.current.finalizeLastAIMessage({
            message: {
                message: 'line1\r\n\r\n\r\nline2',
            },
        });

        const updater = sharedState.setChatHistory.mock.calls.at(-1)[0];
        const updatedHistory = updater([{type: AI, text: 'old', _key: 'ai-1'}]);
        expect(updatedHistory[0].text).toBe('line1\n\nline2');
        expect(updatedHistory[0].isStreaming).toBe(false);
    });

    it('finalizeLastAIMessage fallback', () => {
        const {result} = renderHook(() => useChatHistory());

        result.current.finalizeLastAIMessage({message: {}});

        const updater = sharedState.setChatHistory.mock.calls.at(-1)[0];
        const updatedHistory = updater([{type: AI, text: 'old text', _key: 'ai-1'}]);
        expect(updatedHistory[0].text).toBe('old text');
    });

    it('finalizeLastAIMessage captures responseMetadata from message.responseMetadata on the done payload', () => {
        const {result} = renderHook(() => useChatHistory());
        const responseMetadata = {
            promptTokens: 412,
            completionTokens: 128,
            totalTokens: 540,
            tokensPerSecond: 34.7,
            timeToFirstTokenMillis: 380,
            durationMillis: 3690,
        };

        result.current.finalizeLastAIMessage({message: {message: 'answer', model: 'gpt-4', responseMetadata}});

        const updater = sharedState.setChatHistory.mock.calls.at(-1)[0];
        const updatedHistory = updater([{type: AI, text: 'old', _key: 'ai-1'}]);
        expect(updatedHistory[0].responseMetadata).toEqual(responseMetadata);
    });

    it('finalizeLastAIMessage stores a null responseMetadata for a cancelled turn', () => {
        const {result} = renderHook(() => useChatHistory());

        result.current.finalizeLastAIMessage({message: {message: 'answer', model: 'gpt-4', responseMetadata: null}});

        const updater = sharedState.setChatHistory.mock.calls.at(-1)[0];
        const updatedHistory = updater([{type: AI, text: 'old', _key: 'ai-1'}]);
        expect(updatedHistory[0].responseMetadata).toBeNull();
    });

    it('ensureChatIdFromResponse', () => {
        const {result} = renderHook(() => useChatHistory());

        result.current.ensureChatIdFromResponse({id: 'new-chat-id'});

        expect(sharedState.setChatId).toHaveBeenCalledTimes(1);
        const setChatIdUpdater = sharedState.setChatId.mock.calls[0][0];
        expect(setChatIdUpdater(null)).toBe('new-chat-id');
    });

    it('ensureChatIdFromResponse no-op', () => {
        sharedState.chatId = 'existing-chat-id';
        const {result} = renderHook(() => useChatHistory());

        result.current.ensureChatIdFromResponse({id: 'new-chat-id'});

        expect(sharedState.setChatId).toHaveBeenCalledTimes(1);
        const setChatIdUpdater = sharedState.setChatId.mock.calls[0][0];
        expect(setChatIdUpdater('existing-chat-id')).toBe('existing-chat-id');
    });
});

// ---------------------------------------------------------------------------
// appendNotificationToLastAIMessage
// ---------------------------------------------------------------------------

describe('appendNotificationToLastAIMessage', () => {
    let sharedState;

    beforeEach(() => {
        sharedState = {
            chatId: null,
            setChatId: vi.fn(),
            chatHistory: [{type: AI, text: 'seed', _key: 'seed'}],
            setChatHistory: vi.fn(),
            adoptedChatIdRef: {current: null},
        };
        useSharedData.mockReturnValue(sharedState);
        chatService.findChatDetails.mockResolvedValue({chatMessages: []});
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    it('ignores null input — does not append to history', () => {
        const {result} = renderHook(() => useChatHistory());
        const callsBefore = sharedState.setChatHistory.mock.calls.length;

        result.current.appendNotificationToLastAIMessage(null);

        expect(sharedState.setChatHistory.mock.calls.length).toBe(callsBefore);
    });

    it('ignores empty string input — does not append to history', () => {
        const {result} = renderHook(() => useChatHistory());
        const callsBefore = sharedState.setChatHistory.mock.calls.length;

        result.current.appendNotificationToLastAIMessage('');

        expect(sharedState.setChatHistory.mock.calls.length).toBe(callsBefore);
    });

    it('ignores whitespace-only input — does not append to history', () => {
        const {result} = renderHook(() => useChatHistory());
        const callsBefore = sharedState.setChatHistory.mock.calls.length;

        result.current.appendNotificationToLastAIMessage('   ');

        expect(sharedState.setChatHistory.mock.calls.length).toBe(callsBefore);
    });

    it('appends to the notifications array on the last AI message', () => {
        const {result} = renderHook(() => useChatHistory());

        result.current.appendNotificationToLastAIMessage('Step complete');

        const updater = sharedState.setChatHistory.mock.calls.at(-1)[0];
        const history = [{type: AI, text: 'hello', _key: 'ai-1', notifications: ['previous']}];
        const updatedHistory = updater(history);

        expect(updatedHistory[0].notifications).toEqual(['previous', 'Step complete']);
    });

    it('creates notifications array when none exists on the last AI message', () => {
        const {result} = renderHook(() => useChatHistory());

        result.current.appendNotificationToLastAIMessage('Step complete');

        const updater = sharedState.setChatHistory.mock.calls.at(-1)[0];
        const history = [{type: AI, text: 'hello', _key: 'ai-1'}];
        const updatedHistory = updater(history);

        expect(updatedHistory[0].notifications).toEqual(['Step complete']);
    });

    it('does nothing when the last message is not type AI', () => {
        const {result} = renderHook(() => useChatHistory());

        result.current.appendNotificationToLastAIMessage('Step complete');

        const updater = sharedState.setChatHistory.mock.calls.at(-1)[0];
        const history = [{type: 'USER', text: 'question', _key: 'user-1'}];
        const updatedHistory = updater(history);

        expect(updatedHistory).toBe(history);
    });

    it('does nothing when history is empty', () => {
        const {result} = renderHook(() => useChatHistory());

        result.current.appendNotificationToLastAIMessage('Step complete');

        const updater = sharedState.setChatHistory.mock.calls.at(-1)[0];
        const emptyHistory = [];
        const updatedHistory = updater(emptyHistory);

        expect(updatedHistory).toBe(emptyHistory);
    });
});

// ---------------------------------------------------------------------------
// mergeFetchedChatHistoryWithLocalNotifications (via setChatHistory updater)
// ---------------------------------------------------------------------------

describe('mergeFetchedChatHistoryWithLocalNotifications', () => {
    let sharedState;

    beforeEach(() => {
        sharedState = {
            chatId: 'chat-1',
            setChatId: vi.fn(),
            chatHistory: [],
            setChatHistory: vi.fn(),
            adoptedChatIdRef: {current: null},
        };
        useSharedData.mockReturnValue(sharedState);
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    it('empty fetched history with no local AI+notifications → returns empty array', async () => {
        chatService.findChatDetails.mockResolvedValue({chatMessages: []});

        renderHook(() => useChatHistory());

        await waitFor(() => expect(sharedState.setChatHistory).toHaveBeenCalled());

        const updater = sharedState.setChatHistory.mock.calls.at(-1)[0];
        const previousHistory = [{type: 'USER', text: 'question', _key: 'u1'}];
        const result = updater(previousHistory);

        expect(result).toEqual([]);
    });

    it('empty fetched history where last local message is AI with notifications → returns previousHistory', async () => {
        chatService.findChatDetails.mockResolvedValue({chatMessages: []});

        renderHook(() => useChatHistory());

        await waitFor(() => expect(sharedState.setChatHistory).toHaveBeenCalled());

        const updater = sharedState.setChatHistory.mock.calls.at(-1)[0];
        const previousHistory = [
            {type: AI, text: 'answer', _key: 'ai-1', notifications: ['notification']},
        ];
        const result = updater(previousHistory);

        expect(result).toBe(previousHistory);
    });

    it('non-empty fetched history, last local is not AI → returns fetched history as-is', async () => {
        chatService.findChatDetails.mockResolvedValue({
            chatMessages: [
                {id: 'msg-1', messageType: AI, message: 'answer', model: 'gpt-4'},
            ],
        });

        renderHook(() => useChatHistory());

        await waitFor(() => expect(sharedState.setChatHistory).toHaveBeenCalled());

        const updater = sharedState.setChatHistory.mock.calls.at(-1)[0];
        const previousHistory = [
            {type: 'USER', text: 'question', _key: 'u1'},
        ];
        const result = updater(previousHistory);

        expect(result).toEqual([
            {
                type: AI,
                text: 'answer',
                responseMetadata: null,
                responseMetadataCalls: null,
                messageId: 'msg-1',
                attachments: [],
                commands: [],
                generatedImages: [],
                generatedVideos: [],
                generated3dModels: [],
                pipelineRuns: [],
                _key: 'msg-1'
            },
        ]);
    });

    it('keeps a live streaming placeholder when hydration lands mid-stream', async () => {
        chatService.findChatDetails.mockResolvedValue({
            chatMessages: [
                {id: 'msg-1', messageType: 'USER', message: 'question'},
            ],
        });

        renderHook(() => useChatHistory());

        await waitFor(() => expect(sharedState.setChatHistory).toHaveBeenCalled());

        const updater = sharedState.setChatHistory.mock.calls.at(-1)[0];
        const streamingMessage = {type: AI, text: 'The capital of', _key: 'ai-live', isStreaming: true};
        const result = updater([
            {type: 'USER', text: 'question', _key: 'u1'},
            streamingMessage,
        ]);

        expect(result).toHaveLength(2);
        expect(result[0]).toMatchObject({type: 'USER', messageId: 'msg-1'});
        expect(result[1]).toBe(streamingMessage);
    });

    it('drops the server\'s partial AI row rather than rendering a second bubble', async () => {
        chatService.findChatDetails.mockResolvedValue({
            chatMessages: [
                {id: 'msg-1', messageType: 'USER', message: 'question'},
                {id: 'msg-2', messageType: AI, message: ''},
            ],
        });

        renderHook(() => useChatHistory());

        await waitFor(() => expect(sharedState.setChatHistory).toHaveBeenCalled());

        const updater = sharedState.setChatHistory.mock.calls.at(-1)[0];
        const streamingMessage = {type: AI, text: 'The capital of', _key: 'ai-live', isStreaming: true};
        const result = updater([
            {type: 'USER', text: 'question', _key: 'u1'},
            streamingMessage,
        ]);

        expect(result).toHaveLength(2);
        expect(result[1]).toBe(streamingMessage);
        expect(result[1].text).toBe('The capital of');
    });

    it('non-empty fetched history, last local is AI with notifications, last fetched is not AI → appends local AI message with notifications', async () => {
        chatService.findChatDetails.mockResolvedValue({
            chatMessages: [
                {id: 'msg-1', messageType: 'USER', message: 'question'},
            ],
        });

        renderHook(() => useChatHistory());

        await waitFor(() => expect(sharedState.setChatHistory).toHaveBeenCalled());

        const updater = sharedState.setChatHistory.mock.calls.at(-1)[0];
        const previousHistory = [
            {type: 'USER', text: 'question', _key: 'u1'},
            {type: AI, text: 'answer', _key: 'ai-1', notifications: ['notification']},
        ];
        const result = updater(previousHistory);

        expect(result).toHaveLength(2);
        expect(result[0]).toMatchObject({type: 'USER', text: 'question'});
        expect(result[1]).toMatchObject({
            type: AI,
            notifications: ['notification'],
        });
    });
});

// ---------------------------------------------------------------------------
// hydration suppression for a chat id adopted mid-stream
// ---------------------------------------------------------------------------

describe('hydration on chatId change', () => {
    let sharedState;

    beforeEach(() => {
        sharedState = {
            chatId: null,
            setChatId: vi.fn(),
            chatHistory: [{type: AI, text: 'seed', _key: 'seed'}],
            setChatHistory: vi.fn(),
            adoptedChatIdRef: {current: null},
        };
        useSharedData.mockReturnValue(sharedState);
        chatService.findChatDetails.mockResolvedValue({chatMessages: []});
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    it('does not hydrate for an id adopted from this client\'s own in-flight stream', async () => {
        const {result, rerender} = renderHook(() => useChatHistory());

        result.current.ensureChatIdFromResponse({id: 'chat-streaming'});
        sharedState.chatId = 'chat-streaming';
        rerender();

        await waitFor(() => expect(sharedState.setChatId).toHaveBeenCalled());
        expect(chatService.findChatDetails).not.toHaveBeenCalled();
    });

    it('hydrates when the user selects a chat from the sidebar', async () => {
        const {rerender} = renderHook(() => useChatHistory());

        sharedState.chatId = 'chat-selected';
        rerender();

        await waitFor(() => {
            expect(chatService.findChatDetails).toHaveBeenCalledWith('chat-selected');
        });
    });

    it('hydrates on returning to a chat whose id was adopted during an earlier stream', async () => {
        const {result, rerender} = renderHook(() => useChatHistory());

        result.current.ensureChatIdFromResponse({id: 'chat-a'});
        sharedState.chatId = 'chat-a';
        rerender();

        expect(chatService.findChatDetails).not.toHaveBeenCalled();

        sharedState.chatId = 'chat-b';
        rerender();

        await waitFor(() => {
            expect(chatService.findChatDetails).toHaveBeenCalledWith('chat-b');
        });

        sharedState.chatId = 'chat-a';
        rerender();

        await waitFor(() => {
            expect(chatService.findChatDetails).toHaveBeenCalledWith('chat-a');
        });
    });
});

describe('attachment-aware chat history', () => {
    let sharedState;

    beforeEach(() => {
        sharedState = {
            chatId: null,
            setChatId: vi.fn(),
            chatHistory: [{type: AI, text: 'existing', _key: 'existing'}],
            setChatHistory: vi.fn(),
            adoptedChatIdRef: {current: null},
        };
        useSharedData.mockReturnValue(sharedState);
        chatService.findChatDetails.mockResolvedValue({chatMessages: []});
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    describe('ensureChatIdFromResponse', () => {
        it('adopts the chat id from the `id` key', () => {
            const {result} = renderHook(() => useChatHistory());

            result.current.ensureChatIdFromResponse({id: 'chat-from-id'});

            const chatIdUpdater = sharedState.setChatId.mock.calls.at(-1)[0];
            expect(chatIdUpdater(null)).toBe('chat-from-id');
        });

        it('adopts the chat id from the `chatId` key', () => {
            const {result} = renderHook(() => useChatHistory());

            result.current.ensureChatIdFromResponse({chatId: 'chat-from-chatid'});

            const chatIdUpdater = sharedState.setChatId.mock.calls.at(-1)[0];
            expect(chatIdUpdater(null)).toBe('chat-from-chatid');
        });

        it('prefers `id` when both keys are present', () => {
            const {result} = renderHook(() => useChatHistory());

            result.current.ensureChatIdFromResponse({id: 'from-id', chatId: 'from-chatid'});

            const chatIdUpdater = sharedState.setChatId.mock.calls.at(-1)[0];
            expect(chatIdUpdater(null)).toBe('from-id');
        });

        it('leaves an already-set chat id alone', () => {
            const {result} = renderHook(() => useChatHistory());

            result.current.ensureChatIdFromResponse({chatId: 'new-chat'});

            const chatIdUpdater = sharedState.setChatId.mock.calls.at(-1)[0];
            expect(chatIdUpdater('existing-chat')).toBe('existing-chat');
        });

        it('ignores a payload carrying neither key', () => {
            const {result} = renderHook(() => useChatHistory());
            sharedState.setChatId.mockClear();

            result.current.ensureChatIdFromResponse({messageId: 'msg-1'});

            expect(sharedState.setChatId).not.toHaveBeenCalled();
        });
    });

    describe('attachments mapping', () => {
        it('carries attachments through from a fetched USER message', async () => {
            sharedState.chatId = 'chat-1';
            const attachmentSummary = {id: 'attachment-1', fileName: 'a.png', description: 'the banner'};
            chatService.findChatDetails.mockResolvedValue({
                chatMessages: [
                    {id: 'msg-1', messageType: 'USER', message: 'look', attachments: [attachmentSummary]},
                ],
            });

            renderHook(() => useChatHistory());

            await waitFor(() => expect(sharedState.setChatHistory).toHaveBeenCalled());

            const mappedHistory = sharedState.setChatHistory.mock.calls.at(-1)[0]([]);
            expect(mappedHistory[0].attachments).toEqual([attachmentSummary]);
            expect(mappedHistory[0].messageId).toBe('msg-1');
        });

        it('normalises a missing or null attachments field to an empty array', async () => {
            sharedState.chatId = 'chat-1';
            chatService.findChatDetails.mockResolvedValue({
                chatMessages: [
                    {id: 'msg-1', messageType: 'USER', message: 'no attachments'},
                    {id: 'msg-2', messageType: 'USER', message: 'null attachments', attachments: null},
                ],
            });

            renderHook(() => useChatHistory());

            await waitFor(() => expect(sharedState.setChatHistory).toHaveBeenCalled());

            const mappedHistory = sharedState.setChatHistory.mock.calls.at(-1)[0]([]);
            expect(mappedHistory[0].attachments).toEqual([]);
            expect(mappedHistory[1].attachments).toEqual([]);
        });

        it('still skips progressData rows and folds them into the following AI message', async () => {
            sharedState.chatId = 'chat-1';
            chatService.findChatDetails.mockResolvedValue({
                chatMessages: [
                    {id: 'msg-1', messageType: 'USER', message: 'look', attachments: [{id: 'attachment-1'}]},
                    {
                        id: 'msg-2',
                        messageType: AI,
                        message: '',
                        progressData: {message: 'Reading attached image a.png'}
                    },
                    {id: 'msg-3', messageType: AI, message: 'I see a banner'},
                ],
            });

            renderHook(() => useChatHistory());

            await waitFor(() => expect(sharedState.setChatHistory).toHaveBeenCalled());

            const mappedHistory = sharedState.setChatHistory.mock.calls.at(-1)[0]([]);
            expect(mappedHistory).toHaveLength(2);
            expect(mappedHistory[0].attachments).toEqual([{id: 'attachment-1'}]);
            expect(mappedHistory[1].notifications).toEqual(['Reading attached image a.png']);
        });
    });

    describe('progress left behind by a deleted reply', () => {
        it('is not folded into the reply of the next turn', async () => {
            sharedState.chatId = 'chat-1';
            chatService.findChatDetails.mockResolvedValue({
                chatMessages: [
                    {id: 'msg-1', messageType: 'USER', message: 'first'},
                    {id: 'msg-2', messageType: SYSTEM, message: 'Searching…', progressData: {message: 'Searching…'}},
                    {id: 'msg-4', messageType: 'USER', message: 'second'},
                    {id: 'msg-5', messageType: AI, message: 'done'},
                ],
            });

            renderHook(() => useChatHistory());

            await waitFor(() => expect(sharedState.setChatHistory).toHaveBeenCalled());

            const mappedHistory = sharedState.setChatHistory.mock.calls.at(-1)[0]([]);
            expect(mappedHistory.map((message) => message.messageId)).toEqual(['msg-1', 'msg-4', 'msg-5']);
            expect(mappedHistory[2].notifications).toBeUndefined();
        });
    });

    describe('persisted failures', () => {
        it('come back as the error the user saw, with what Analyze needs', async () => {
            sharedState.chatId = 'chat-1';
            chatService.findChatDetails.mockResolvedValue({
                chatMessages: [
                    {id: 'msg-1', messageType: 'USER', message: 'search the web', commands: ['agile']},
                    {id: 'msg-2', messageType: SYSTEM, message: 'Searching…', progressData: {message: 'Searching…'}},
                    {
                        id: 'msg-3',
                        messageType: SYSTEM,
                        message: 'An unexpected error occurred. Please try again.',
                        timestamp: '2026-11-05T17:27:20.200Z',
                        progressData: {
                            chatId: 'chat-1', message: 'An unexpected error occurred. Please try again.',
                            code: 'internal', occurredAt: '2026-11-05T17:27:20.138Z',
                        },
                    },
                    {id: 'msg-4', messageType: 'USER', message: 'again'},
                    {id: 'msg-5', messageType: AI, message: 'done'},
                ],
            });

            renderHook(() => useChatHistory());

            await waitFor(() => expect(sharedState.setChatHistory).toHaveBeenCalled());

            const mappedHistory = sharedState.setChatHistory.mock.calls.at(-1)[0]([]);
            expect(mappedHistory.map((message) => message.type)).toEqual(['USER', 'ERROR', 'USER', AI]);
            expect(mappedHistory[1]).toMatchObject({
                text: 'An unexpected error occurred. Please try again.', code: 'internal',
                occurredAt: '2026-11-05T17:27:20.138Z', analyzable: true, failedCommands: ['agile'],
            });
            expect(mappedHistory[3].notifications).toBeUndefined();
        });

        it('a failure saved before occurredAt existed uses its own timestamp', async () => {
            sharedState.chatId = 'chat-1';
            chatService.findChatDetails.mockResolvedValue({
                chatMessages: [
                    {
                        id: 'msg-1', messageType: SYSTEM, message: 'Add a model key.', timestamp: '2026-11-01T10:00:00Z',
                        progressData: {message: 'Add a model key.', code: 'LLM_KEY_MISSING'},
                    },
                ],
            });

            renderHook(() => useChatHistory());

            await waitFor(() => expect(sharedState.setChatHistory).toHaveBeenCalled());

            const [failure] = sharedState.setChatHistory.mock.calls.at(-1)[0]([]);
            expect(failure).toMatchObject({type: 'ERROR', occurredAt: '2026-11-01T10:00:00Z', analyzable: false});
        });
    });

    describe('traceId mapping', () => {
        it('comes back on a reply and on a failed turn, and is absent where there is none', async () => {
            sharedState.chatId = 'chat-1';
            chatService.findChatDetails.mockResolvedValue({
                chatMessages: [
                    {id: 'u1', messageType: 'USER', message: 'hello'},
                    {id: 'a1', messageType: 'ASSISTANT', message: 'hi', traceId: '0f62dc07eedbceba0def93c375d32671'},
                    {id: 'a2', messageType: 'ASSISTANT', message: 'older'},
                    {
                        id: 's1', messageType: 'SYSTEM', message: 'It failed.',
                        progressData: {message: 'It failed.', code: 'internal', traceId: '1f62dc07eedbceba0def93c375d32671'},
                    },
                    {id: 's2', messageType: 'SYSTEM', message: 'It failed.', progressData: {message: 'It failed.', code: 'internal'}},
                ],
            });

            renderHook(() => useChatHistory());

            await waitFor(() => {
                const history = sharedState.setChatHistory.mock.calls
                    .map(([update]) => update)
                    .filter((update) => typeof update === 'function')
                    .at(-1)([]);

                expect(history.map((message) => message.traceId)).toEqual([
                    undefined, '0f62dc07eedbceba0def93c375d32671', undefined, '1f62dc07eedbceba0def93c375d32671', undefined,
                ]);
            });
        });
    });

    describe('elicitationResponse mapping', () => {
        it('prefers the resolved summary over the raw action', async () => {
            sharedState.chatId = 'chat-1';
            chatService.findChatDetails.mockResolvedValue({
                chatMessages: [
                    {
                        id: 'msg-1',
                        messageType: SYSTEM,
                        message: 'No assignee could be found in the request. Who should this story be assigned to?',
                        elicitationId: '05bb3d71-7da5-4536-996a-e5b5e460fda0',
                        elicitationResponse: {
                            action: 'ACCEPT',
                            content: {assigneeAccountId: '70121:ad77bd3b-88c0-4373-ab9d-db11b7b9dae9'},
                            summary: 'isaac',
                        },
                    },
                ],
            });

            renderHook(() => useChatHistory());

            await waitFor(() => expect(sharedState.setChatHistory).toHaveBeenCalled());

            const mappedHistory = sharedState.setChatHistory.mock.calls.at(-1)[0]([]);
            expect(mappedHistory[0].elicitationResponse).toBe('isaac');
        });

        it('falls back to the raw action when no summary is present', async () => {
            sharedState.chatId = 'chat-1';
            chatService.findChatDetails.mockResolvedValue({
                chatMessages: [
                    {
                        id: 'msg-1',
                        messageType: SYSTEM,
                        message: 'Confirm action',
                        elicitationId: 'elicit-legacy',
                        elicitationResponse: {action: 'accept'},
                    },
                ],
            });

            renderHook(() => useChatHistory());

            await waitFor(() => expect(sharedState.setChatHistory).toHaveBeenCalled());

            const mappedHistory = sharedState.setChatHistory.mock.calls.at(-1)[0]([]);
            expect(mappedHistory[0].elicitationResponse).toBe('accept');
        });

        it('does not set elicitationResponse on a SYSTEM message with no elicitationId', async () => {
            sharedState.chatId = 'chat-1';
            chatService.findChatDetails.mockResolvedValue({
                chatMessages: [
                    {id: 'msg-1', messageType: SYSTEM, message: 'The model was switched to qwen3.5-9b.'},
                ],
            });

            renderHook(() => useChatHistory());

            await waitFor(() => expect(sharedState.setChatHistory).toHaveBeenCalled());

            const mappedHistory = sharedState.setChatHistory.mock.calls.at(-1)[0]([]);
            expect(mappedHistory[0].elicitationResponse).toBeUndefined();
        });
    });

    describe('responseMetadata mapping', () => {
        it('carries responseMetadata through from a fetched AI message', async () => {
            sharedState.chatId = 'chat-1';
            const responseMetadata = {
                promptTokens: 412,
                completionTokens: 128,
                totalTokens: 540,
                tokensPerSecond: 34.7,
                timeToFirstTokenMillis: 380,
                durationMillis: 3690,
            };
            chatService.findChatDetails.mockResolvedValue({
                chatMessages: [
                    {id: 'msg-1', messageType: AI, message: 'answer', model: 'gpt-4', responseMetadata},
                ],
            });

            renderHook(() => useChatHistory());

            await waitFor(() => expect(sharedState.setChatHistory).toHaveBeenCalled());

            const mappedHistory = sharedState.setChatHistory.mock.calls.at(-1)[0]([]);
            expect(mappedHistory[0].responseMetadata).toEqual(responseMetadata);
        });

        it('normalises a missing responseMetadata field to null', async () => {
            sharedState.chatId = 'chat-1';
            chatService.findChatDetails.mockResolvedValue({
                chatMessages: [
                    {id: 'msg-1', messageType: AI, message: 'answer', model: 'gpt-4'},
                ],
            });

            renderHook(() => useChatHistory());

            await waitFor(() => expect(sharedState.setChatHistory).toHaveBeenCalled());

            const mappedHistory = sharedState.setChatHistory.mock.calls.at(-1)[0]([]);
            expect(mappedHistory[0].responseMetadata).toBeNull();
        });
    });

    describe('seeded vision notification', () => {
        it('replaces the seeded step with the first real progress frame', () => {
            const {result} = renderHook(() => useChatHistory());

            result.current.appendNotificationToLastAIMessage('Reading attached image screenshot.png');

            const historyUpdater = sharedState.setChatHistory.mock.calls.at(-1)[0];
            const updatedHistory = historyUpdater([
                {type: 'USER', text: 'look', _key: 'u1'},
                {type: AI, text: '', _key: 'ai1', notifications: ['Reading 1 image…'], hasSeededNotification: true},
            ]);

            expect(updatedHistory[1].notifications).toEqual(['Reading attached image screenshot.png']);
            expect(updatedHistory[1].hasSeededNotification).toBe(false);
        });

        it('appends normally once the seed has been replaced', () => {
            const {result} = renderHook(() => useChatHistory());

            result.current.appendNotificationToLastAIMessage('Second step');

            const historyUpdater = sharedState.setChatHistory.mock.calls.at(-1)[0];
            const updatedHistory = historyUpdater([
                {type: AI, text: '', _key: 'ai1', notifications: ['First step'], hasSeededNotification: false},
            ]);

            expect(updatedHistory[0].notifications).toEqual(['First step', 'Second step']);
        });
    });

    describe('unfulfilled vision seed', () => {
        function finalizeWith(previousHistory) {
            const {result} = renderHook(() => useChatHistory());

            result.current.finalizeLastAIMessage({message: {message: 'done', model: 'llama'}});

            const updater = sharedState.setChatHistory.mock.calls.at(-1)[0];

            return updater(previousHistory);
        }

        it('drops a seeded step the backend never replaced, rather than marking it completed', () => {
            const updatedHistory = finalizeWith([{
                type: AI,
                text: '',
                _key: 'ai-1',
                notifications: ['Reading 1 image…'],
                hasSeededNotification: true,
            }]);

            expect(updatedHistory[0].notifications).toEqual([]);
            expect(updatedHistory[0].hasSeededNotification).toBe(false);
            expect(updatedHistory[0].visionStepUnconfirmed).toBe(true);
        });

        it('keeps real progress steps and does not flag the turn', () => {
            const updatedHistory = finalizeWith([{
                type: AI,
                text: '',
                _key: 'ai-1',
                notifications: ['Reading attached image screenshot.png'],
                hasSeededNotification: false,
            }]);

            expect(updatedHistory[0].notifications).toEqual(['Reading attached image screenshot.png']);
            expect(updatedHistory[0].visionStepUnconfirmed).toBe(false);
        });
    });

    describe('updateSeededNotificationText', () => {
        it('rewrites the seeded step while leaving it seeded', () => {
            const {result} = renderHook(() => useChatHistory());

            result.current.updateSeededNotificationText('Still reading…');

            const updater = sharedState.setChatHistory.mock.calls.at(-1)[0];
            const updatedHistory = updater([{
                type: AI,
                text: '',
                _key: 'ai-1',
                notifications: ['Reading 1 image…'],
                hasSeededNotification: true,
            }]);

            expect(updatedHistory[0].notifications).toEqual(['Still reading…']);
            expect(updatedHistory[0].hasSeededNotification).toBe(true);
        });

        it('leaves a log the backend already owns alone', () => {
            const {result} = renderHook(() => useChatHistory());

            result.current.updateSeededNotificationText('Still reading…');

            const updater = sharedState.setChatHistory.mock.calls.at(-1)[0];
            const previousHistory = [{
                type: AI,
                text: '',
                _key: 'ai-1',
                notifications: ['Reading attached image screenshot.png'],
                hasSeededNotification: false,
            }];

            expect(updater(previousHistory)).toBe(previousHistory);
        });
    });

    describe('stopStreamingLastAIMessage', () => {
        it('clears the streaming flag on the last AI entry', () => {
            const {result} = renderHook(() => useChatHistory());

            result.current.stopStreamingLastAIMessage();

            const updater = sharedState.setChatHistory.mock.calls.at(-1)[0];
            const updatedHistory = updater([{type: AI, text: 'partial', _key: 'ai-1', isStreaming: true}]);

            expect(updatedHistory[0].isStreaming).toBe(false);
            expect(updatedHistory[0].text).toBe('partial');
        });

        it('leaves history untouched when the last entry is not an AI message', () => {
            const {result} = renderHook(() => useChatHistory());

            result.current.stopStreamingLastAIMessage();

            const updater = sharedState.setChatHistory.mock.calls.at(-1)[0];
            const previousHistory = [{type: 'USER', text: 'question', _key: 'u1'}];

            expect(updater(previousHistory)).toBe(previousHistory);
        });
    });

    describe('appendSystemMessage', () => {
        it('appends a new SYSTEM entry carrying the given text', () => {
            const {result} = renderHook(() => useChatHistory());

            result.current.appendSystemMessage('Chat canceled.');

            const updater = sharedState.setChatHistory.mock.calls.at(-1)[0];
            const previousHistory = [
                {type: AI, text: 'partial answer', _key: 'ai-1', isStreaming: false},
            ];
            const updatedHistory = updater(previousHistory);

            expect(updatedHistory).toHaveLength(2);
            expect(updatedHistory[0]).toBe(previousHistory[0]);
            expect(updatedHistory[1]).toMatchObject({type: 'SYSTEM', text: 'Chat canceled.'});
            expect(updatedHistory[1]._key).toBeTruthy();
        });

        it('does nothing for a blank or missing message', () => {
            const {result} = renderHook(() => useChatHistory());

            result.current.appendSystemMessage('');
            result.current.appendSystemMessage(undefined);

            expect(sharedState.setChatHistory).not.toHaveBeenCalled();
        });
    });

    describe('appendErrorMessage', () => {
        it('appends a new ERROR entry carrying the given text', () => {
            const {result} = renderHook(() => useChatHistory());

            result.current.appendErrorMessage('The model backend timed out.');

            const updater = sharedState.setChatHistory.mock.calls.at(-1)[0];
            const previousHistory = [
                {type: AI, text: 'partial answer', _key: 'ai-1', isStreaming: false},
            ];
            const updatedHistory = updater(previousHistory);

            expect(updatedHistory).toHaveLength(2);
            expect(updatedHistory[0]).toBe(previousHistory[0]);
            expect(updatedHistory[1]).toMatchObject({type: ERROR, text: 'The model backend timed out.'});
            expect(updatedHistory[1]._key).toBeTruthy();
        });

        it('does nothing for a blank or missing message', () => {
            const {result} = renderHook(() => useChatHistory());

            result.current.appendErrorMessage('');
            result.current.appendErrorMessage(undefined);

            expect(sharedState.setChatHistory).not.toHaveBeenCalled();
        });
    });

    describe('updateAttachmentStatus', () => {
        it('merges the outcome into the attachment named by attachmentId on the last USER message', () => {
            const {result} = renderHook(() => useChatHistory());

            result.current.updateAttachmentStatus({
                attachmentId: 'attachment-1',
                chatId: 'chat-1',
                described: false,
                reason: null,
                indexed: false,
                extractionReason: 'DOCUMENT_UNREADABLE',
                chunkCount: null,
            });

            const updater = sharedState.setChatHistory.mock.calls.at(-1)[0];
            const updatedHistory = updater([
                {type: 'USER', text: 'look', _key: 'u1', attachments: [{id: 'attachment-1', fileName: 'a.pdf'}]},
                {type: AI, text: '', _key: 'ai1', isStreaming: true},
            ]);

            expect(updatedHistory[0].attachments[0]).toMatchObject({
                id: 'attachment-1',
                fileName: 'a.pdf',
                indexed: false,
                extractionReason: 'DOCUMENT_UNREADABLE',
            });
        });

        it('ignores an update keyed by id rather than attachmentId', () => {
            const {result} = renderHook(() => useChatHistory());
            sharedState.setChatHistory.mockClear();

            result.current.updateAttachmentStatus({id: 'attachment-1', described: false});

            expect(sharedState.setChatHistory).not.toHaveBeenCalled();
        });

        it('finds the attachment on an earlier USER message when the last one does not carry it', () => {
            const {result} = renderHook(() => useChatHistory());

            result.current.updateAttachmentStatus({attachmentId: 'attachment-1', described: false, reason: 'VISION_UNAVAILABLE'});

            const updater = sharedState.setChatHistory.mock.calls.at(-1)[0];
            const updatedHistory = updater([
                {type: 'USER', text: 'first', _key: 'u1', attachments: [{id: 'attachment-1'}]},
                {type: AI, text: 'answer', _key: 'ai1'},
                {type: 'USER', text: 'second', _key: 'u2', attachments: []},
            ]);

            expect(updatedHistory[0].attachments[0]).toMatchObject({described: false, reason: 'VISION_UNAVAILABLE'});
            expect(updatedHistory[2].attachments).toEqual([]);
        });

        it('is a no-op without an attachment id', () => {
            const {result} = renderHook(() => useChatHistory());
            sharedState.setChatHistory.mockClear();

            result.current.updateAttachmentStatus({described: false});

            expect(sharedState.setChatHistory).not.toHaveBeenCalled();
        });

        it('leaves history untouched when no attachment matches', () => {
            const {result} = renderHook(() => useChatHistory());

            result.current.updateAttachmentStatus({attachmentId: 'attachment-unknown', indexed: false});

            const updater = sharedState.setChatHistory.mock.calls.at(-1)[0];
            const previousHistory = [
                {type: 'USER', text: 'look', _key: 'u1', attachments: [{id: 'attachment-1'}]},
            ];

            expect(updater(previousHistory)).toBe(previousHistory);
        });
    });

    describe('adoptMessageIdForLastUserMessage', () => {
        it('sets messageId on the last USER entry without touching its _key', () => {
            const {result} = renderHook(() => useChatHistory());

            result.current.adoptMessageIdForLastUserMessage('msg-99');

            const historyUpdater = sharedState.setChatHistory.mock.calls.at(-1)[0];
            const updatedHistory = historyUpdater([
                {type: 'USER', text: 'first', _key: 'u1'},
                {type: 'USER', text: 'second', _key: 'u2'},
                {type: AI, text: '', _key: 'ai1'},
            ]);

            expect(updatedHistory[1]).toMatchObject({messageId: 'msg-99', _key: 'u2'});
            expect(updatedHistory[0].messageId).toBeUndefined();
        });

        it('is a no-op without a message id', () => {
            const {result} = renderHook(() => useChatHistory());
            sharedState.setChatHistory.mockClear();

            result.current.adoptMessageIdForLastUserMessage(undefined);

            expect(sharedState.setChatHistory).not.toHaveBeenCalled();
        });

        it('leaves history untouched when there is no USER entry', () => {
            const {result} = renderHook(() => useChatHistory());

            result.current.adoptMessageIdForLastUserMessage('msg-99');

            const historyUpdater = sharedState.setChatHistory.mock.calls.at(-1)[0];
            const previousHistory = [{type: AI, text: 'only ai', _key: 'ai1'}];

            expect(historyUpdater(previousHistory)).toBe(previousHistory);
        });
    });
});

/* Name deliberately avoids the "useChatHistory" prefix, so that suite stays runnable alone. */
describe('chat history support for stream recovery', () => {
    let sharedState;

    beforeEach(() => {
        sharedState = {
            chatId: 'chat-1',
            setChatId: vi.fn(),
            chatHistory: [{type: AI, text: 'existing', _key: 'existing'}],
            setChatHistory: vi.fn(),
            adoptedChatIdRef: {current: null},
        };
        useSharedData.mockReturnValue(sharedState);
        chatService.findChatDetails.mockResolvedValue({chatMessages: []});
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    describe('reloadChatHistory', () => {
        it('fetches even for an id this client adopted from its own stream', async () => {
            const {result} = renderHook(() => useChatHistory());

            await waitFor(() => {
                expect(chatService.findChatDetails).toHaveBeenCalled();
            });

            /* Exactly the state that makes the hydration effect skip. */
            result.current.ensureChatIdFromResponse({chatId: 'chat-1'});
            chatService.findChatDetails.mockClear();

            await result.current.reloadChatHistory();

            expect(chatService.findChatDetails).toHaveBeenCalledWith('chat-1');
        });

        it('does nothing without a chat id', async () => {
            sharedState.chatId = null;

            const {result} = renderHook(() => useChatHistory());
            chatService.findChatDetails.mockClear();

            await result.current.reloadChatHistory();

            expect(chatService.findChatDetails).not.toHaveBeenCalled();
        });

        it('rejects so the caller can decide what a failed reload means', async () => {
            const {result} = renderHook(() => useChatHistory());
            chatService.findChatDetails.mockRejectedValue(new Error('offline'));

            await expect(result.current.reloadChatHistory()).rejects.toThrow('offline');
        });
    });

    describe('stopStreamingLastAIMessage', () => {
        it('clears the streaming and seeded flags on the last AI entry', () => {
            const {result} = renderHook(() => useChatHistory());

            result.current.stopStreamingLastAIMessage();

            const historyUpdater = sharedState.setChatHistory.mock.calls.at(-1)[0];
            const updatedHistory = historyUpdater([
                {type: AI, text: 'partial', _key: 'ai1', isStreaming: true, hasSeededNotification: true},
            ]);

            expect(updatedHistory[0]).toMatchObject({
                isStreaming: false,
                hasSeededNotification: false,
                text: 'partial',
                _key: 'ai1',
            });
        });
    });
});
