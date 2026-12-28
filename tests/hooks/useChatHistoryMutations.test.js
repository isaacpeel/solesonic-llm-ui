import {describe, it, expect, vi} from 'vitest';
import {renderHook} from '@testing-library/react';
import useChatHistoryMutations from '../../src/hooks/useChatHistoryMutations.js';
import {AI, ERROR, SYSTEM, USER} from '../../src/chat/message/ChatMessage.jsx';

function renderMutations() {
    const setChatHistory = vi.fn();
    const {result} = renderHook(() => useChatHistoryMutations({
        setChatHistory,
        setChatId: vi.fn(),
        adoptedChatIdRef: {current: null},
    }));

    const applyLastUpdate = (previousHistory) => {
        const historyUpdater = setChatHistory.mock.calls.at(-1)[0];

        return historyUpdater(previousHistory);
    };

    return {mutations: result.current, setChatHistory, applyLastUpdate};
}

describe('mergeMetadataIntoLastAIMessage', () => {
    it('merges metadata onto the streaming AI message, last write winning per key', () => {
        const {mutations, applyLastUpdate} = renderMutations();
        const previousHistory = [
            {type: USER, text: 'start a game', _key: 'user-1'},
            {type: AI, text: '', _key: 'ai-1', metadata: {kept: 'value', replaced: 'old'}},
        ];

        mutations.mergeMetadataIntoLastAIMessage({replaced: 'new', added: true});
        const nextHistory = applyLastUpdate(previousHistory);

        expect(nextHistory[1].metadata).toEqual({kept: 'value', replaced: 'new', added: true});
        expect(nextHistory[0]).toBe(previousHistory[0]);
    });

    it('starts the metadata when the message has none', () => {
        const {mutations, applyLastUpdate} = renderMutations();

        mutations.mergeMetadataIntoLastAIMessage({added: true});
        const nextHistory = applyLastUpdate([{type: AI, text: '', _key: 'ai-1'}]);

        expect(nextHistory[0].metadata).toEqual({added: true});
    });

    it('leaves history alone when the last entry is not an AI message', () => {
        const {mutations, applyLastUpdate} = renderMutations();
        const previousHistory = [{type: USER, text: 'hello', _key: 'user-1'}];

        mutations.mergeMetadataIntoLastAIMessage({added: true});

        expect(applyLastUpdate(previousHistory)).toBe(previousHistory);
    });

    it('ignores metadata that is not an object', () => {
        const {mutations, setChatHistory} = renderMutations();

        mutations.mergeMetadataIntoLastAIMessage(null);
        mutations.mergeMetadataIntoLastAIMessage('text');
        mutations.mergeMetadataIntoLastAIMessage(['list']);

        expect(setChatHistory).not.toHaveBeenCalled();
    });
});

describe('appendErrorMessage', () => {
    const failure = 'An unexpected error occurred. Please try again.';

    it('adds an error with its details and the failed turn\'s commands', () => {
        const {mutations, applyLastUpdate} = renderMutations();
        mutations.appendErrorMessage(failure, {code: 'internal', occurredAt: '2026-11-05T17:27:20.138Z', analyzable: true});

        const history = applyLastUpdate([{type: USER, text: 'q', commands: ['agile']}, {type: AI, text: ''}]);

        expect(history.at(-1)).toMatchObject({
            type: ERROR, text: failure, code: 'internal', occurredAt: '2026-11-05T17:27:20.138Z',
            analyzable: true, failedCommands: ['agile'],
        });
    });

    it('merges the RUN_ERROR that repeats a failure frame into one error', () => {
        const {mutations, applyLastUpdate} = renderMutations();
        mutations.appendErrorMessage(failure, {code: 'internal', occurredAt: '2026-11-05T17:27:20.138Z', analyzable: true});
        const afterFailureFrame = applyLastUpdate([{type: USER, text: 'q'}]);

        mutations.appendErrorMessage(failure, {code: 'internal', occurredAt: undefined, analyzable: true});
        const afterRunError = applyLastUpdate(afterFailureFrame);

        expect(afterRunError).toHaveLength(2);
        expect(afterRunError[1]).toMatchObject({occurredAt: '2026-11-05T17:27:20.138Z', analyzable: true});
    });

    it('a different error is its own message, and errors without details are not analyzable', () => {
        const {mutations, applyLastUpdate} = renderMutations();
        mutations.appendErrorMessage('first');
        const once = applyLastUpdate([]);
        mutations.appendErrorMessage('second');

        const history = applyLastUpdate(once);

        expect(history.map((message) => message.text)).toEqual(['first', 'second']);
        expect(history.every((message) => message.analyzable === false)).toBe(true);
    });
});

describe('finalizeLastAIMessage', () => {
    it('adopts the persisted message id from the finished frame', () => {
        const {mutations, applyLastUpdate} = renderMutations();
        const previousHistory = [
            {type: USER, text: 'draw a lighthouse', _key: 'user-1'},
            {type: AI, text: 'Here it is', _key: 'ai-1', isStreaming: true},
        ];

        mutations.finalizeLastAIMessage({message: {id: 'assistant-1', message: 'Here it is'}});
        const nextHistory = applyLastUpdate(previousHistory);

        expect(nextHistory[1].messageId).toBe('assistant-1');
    });

    it('keeps an existing message id when the finished frame has none', () => {
        const {mutations, applyLastUpdate} = renderMutations();
        const previousHistory = [
            {type: AI, text: 'Here it is', _key: 'ai-1', messageId: 'assistant-1', isStreaming: true},
        ];

        mutations.finalizeLastAIMessage({message: {message: 'Here it is'}});
        const nextHistory = applyLastUpdate(previousHistory);

        expect(nextHistory[0].messageId).toBe('assistant-1');
    });
});

describe('the trace id of a finished turn', () => {
    const traceId = '0f62dc07eedbceba0def93c375d32671';
    const finish = (history, message = {message: 'done', traceId}) => {
        const {mutations, applyLastUpdate} = renderMutations();
        mutations.finalizeLastAIMessage({message});

        return applyLastUpdate(history).map((entry) => entry.traceId);
    };

    it('is put on the reply', () => {
        expect(finish([{type: USER, text: 'q'}, {type: AI, text: 'a'}])).toEqual([undefined, traceId]);
    });

    it('is put on every reply of a turn that a prompt split, and on no earlier turn', () => {
        expect(finish([
            {type: AI, text: 'an older reply'},
            {type: USER, text: 'q'},
            {type: AI, text: 'before the prompt'},
            {type: SYSTEM, text: 'prompt', elicitationResponse: 'yes'},
            {type: AI, text: 'after the prompt'},
        ])).toEqual([undefined, undefined, traceId, undefined, traceId]);
    });

    it('reaches the reply before a prompt that was dismissed', () => {
        expect(finish([
            {type: USER, text: 'q'},
            {type: AI, text: 'before the prompt'},
            {type: SYSTEM, text: 'prompt', elicitationResponse: 'Typed instead'},
        ])).toEqual([undefined, traceId, undefined]);
    });

    it('is absent when the finished frame has none', () => {
        expect(finish([{type: USER, text: 'q'}, {type: AI, text: 'a'}], {message: 'done'})).toEqual([undefined, undefined]);
    });
});

describe('removeMessage', () => {
    it('removes only the entry with the given message id', () => {
        const {mutations, applyLastUpdate} = renderMutations();
        const previousHistory = [
            {type: USER, text: 'first', _key: 'user-1', messageId: 'message-1'},
            {type: AI, text: 'second', _key: 'ai-1', messageId: 'message-2'},
            {type: USER, text: 'unsaved', _key: 'user-2'},
        ];

        mutations.removeMessage('message-1');

        expect(applyLastUpdate(previousHistory)).toEqual([previousHistory[1], previousHistory[2]]);
    });

    it('leaves history alone when no entry matches', () => {
        const {mutations, applyLastUpdate} = renderMutations();
        const previousHistory = [{type: USER, text: 'first', _key: 'user-1', messageId: 'message-1'}];

        mutations.removeMessage('message-9');

        expect(applyLastUpdate(previousHistory)).toBe(previousHistory);
    });

    it('does nothing without a message id', () => {
        const {mutations, setChatHistory} = renderMutations();

        mutations.removeMessage(undefined);

        expect(setChatHistory).not.toHaveBeenCalled();
    });
});

describe('finalizeLastAIMessage on a system-generated outcome', () => {
    it('marks the bubble a cancelled turn left behind', () => {
        const {mutations, applyLastUpdate} = renderMutations();
        const previousHistory = [{type: AI, text: 'Partial', _key: 'ai-1', isStreaming: true}];

        mutations.finalizeLastAIMessage({message: {id: 'system-1', messageType: 'SYSTEM', message: 'Chat canceled'}});

        expect(applyLastUpdate(previousHistory)[0].systemGenerated).toBe(true);
    });

    it('does not mark a normal reply', () => {
        const {mutations, applyLastUpdate} = renderMutations();
        const previousHistory = [{type: AI, text: 'Partial', _key: 'ai-1', isStreaming: true}];

        mutations.finalizeLastAIMessage({message: {id: 'assistant-1', messageType: 'ASSISTANT', message: 'Done'}});

        expect(applyLastUpdate(previousHistory)[0].systemGenerated).toBe(false);
    });
});
