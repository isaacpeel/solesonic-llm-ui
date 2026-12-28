import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {cleanup, renderHook} from '@testing-library/react';
import useAutoSpeak from '../../src/hooks/useAutoSpeak.js';
import {AI, ERROR, SYSTEM, USER} from '../../src/chat/message/ChatMessage.jsx';

let player;

const question = (overrides = {}) => ({_key: 'user-1', messageId: 'u1', type: USER, text: 'Hi', ...overrides});
const reply = (text, overrides = {}) => ({_key: 'ai-1', type: AI, text, isStreaming: true, ...overrides});

function follow(initial) {
    const base = {enabled: true, recovering: false, turnInProgress: true, player};
    const {rerender} = renderHook((props) => useAutoSpeak(props), {initialProps: {...base, ...initial}});

    return (next) => rerender({...base, ...next});
}

const lastFeed = () => player.feed.mock.lastCall;

beforeEach(() => {
    player = {feed: vi.fn(), rekey: vi.fn(), drop: vi.fn()};
});

afterEach(cleanup);

describe('useAutoSpeak', () => {
    it('feeds a reply while it streams and says when it is final', () => {
        const update = follow({messages: [question()]});

        update({messages: [question(), reply('')]});
        update({messages: [question(), reply('Hello there. How')]});
        expect(lastFeed()).toEqual(['ai-1', 'Hello there. How', false]);

        update({messages: [question(), reply('Hello there. How are you?', {isStreaming: false})], turnInProgress: false});
        expect(lastFeed()).toEqual(['ai-1', 'Hello there. How are you?', true]);
    });

    it('never speaks while it is off', () => {
        const update = follow({messages: [question(), reply('Hello there. ')], enabled: false});

        update({messages: [question(), reply('Hello there. Bye.', {isStreaming: false})], enabled: false});
        expect(player.feed).not.toHaveBeenCalled();
    });

    it('never speaks history, the welcome message, errors or system notices', () => {
        const update = follow({messages: [{_key: 'welcome', type: AI, text: 'Hi!', ephemeral: true}], turnInProgress: false});

        update({
            messages: [
                question(),
                reply('Old reply.', {isStreaming: false}),
                {_key: 'system', type: SYSTEM, text: 'Stopped.'},
                {_key: 'error', type: ERROR, text: 'Broken.'},
            ],
            turnInProgress: false,
        });
        expect(player.feed).not.toHaveBeenCalled();
    });

    it('drops a streaming bubble that turns out to be a notice or an error', () => {
        const update = follow({messages: [question(), reply('Par')]});

        update({messages: [question(), reply('Cancelled.', {isStreaming: false, systemGenerated: true})], turnInProgress: false});
        expect(player.drop).toHaveBeenCalledWith('ai-1');

        player.drop.mockClear();
        update({messages: [question(), reply('Broken.', {isStreaming: false, type: ERROR})], turnInProgress: false});
        expect(player.drop).toHaveBeenCalledWith('ai-1');
    });

    it('speaks a reply from its start when the setting arrives mid-stream, but not one that has ended', () => {
        const update = follow({messages: [question(), reply('First. ')], enabled: false});

        update({messages: [question(), reply('First. Second. ')]});
        expect(player.feed).toHaveBeenCalledWith('ai-1', 'First. Second. ', false);

        player.feed.mockClear();
        cleanup();
        const updateEnded = follow({messages: [question(), reply('First. ')], enabled: false});
        const ended = [question(), reply('First. Second.', {isStreaming: false})];
        updateEnded({messages: ended, enabled: false, turnInProgress: false});
        updateEnded({messages: ended, turnInProgress: false});
        expect(player.feed).not.toHaveBeenCalled();
    });

    it('holds the end back while the stream is being recovered', () => {
        const update = follow({messages: [question(), reply('One is here. Two')]});

        update({messages: [question(), reply('One is here. Two', {isStreaming: false})], recovering: true});
        expect(lastFeed()).toEqual(['ai-1', 'One is here. Two', false]);
    });

    it('follows a reply that comes back from history under a new key', () => {
        const update = follow({messages: [question(), reply('One is here. Two')]});
        const reloaded = [question({_key: 'u1'}), reply('One is here. Two is here.', {_key: 'a1', messageId: 'a1', isStreaming: false})];

        update({messages: reloaded, recovering: true});
        expect(player.rekey).toHaveBeenCalledWith('ai-1', 'a1');
        expect(player.drop).not.toHaveBeenCalled();

        update({messages: reloaded, turnInProgress: false});
        expect(lastFeed()).toEqual(['a1', 'One is here. Two is here.', true]);
    });

    it('does not follow into the reply to another message', () => {
        const update = follow({messages: [question(), reply('One is here. Two')]});

        update({
            messages: [question({_key: 'u9', messageId: 'u9'}), reply('Other.', {_key: 'a9', isStreaming: false})],
            turnInProgress: false,
        });
        expect(player.rekey).not.toHaveBeenCalled();
        expect(player.drop).toHaveBeenCalledWith('ai-1');
        expect(player.feed).not.toHaveBeenCalledWith('a9', expect.anything(), expect.anything());
    });

    it('keeps the place of a reply that is about to be replayed', () => {
        const update = follow({messages: [question(), reply('One is here. Two', {_key: 'run-1'})]});

        update({messages: [question()], turnInProgress: false});
        expect(player.drop).not.toHaveBeenCalled();

        update({messages: [question(), reply('One', {_key: 'run-1'})]});
        expect(lastFeed()).toEqual(['run-1', 'One', false]);
    });

    it('drops a reply whose run turns out to have failed', () => {
        const update = follow({messages: [question(), reply('One is here. Two', {_key: 'run-1'})]});

        update({messages: [question(), {_key: 'e1', type: ERROR, text: 'Broken.'}], turnInProgress: false});
        expect(player.drop).toHaveBeenCalledWith('run-1');
    });

    it('drops a reply that was deleted, even beside another reply to the same message', () => {
        const first = reply('First.', {_key: 'a1', messageId: 'a1', isStreaming: false});
        const second = reply('Second.', {_key: 'a2', messageId: 'a2', isStreaming: false});
        const update = follow({messages: [question(), first, second], enabled: false, turnInProgress: false});

        update({messages: [question(), first], enabled: false, turnInProgress: false});
        expect(player.drop).toHaveBeenCalledWith('a2');
        expect(player.rekey).not.toHaveBeenCalled();
    });

    it('finishes the text before a form when the answer opens a new bubble', () => {
        const update = follow({messages: [question(), reply('Before the form')]});

        update({messages: [
            question(),
            reply('Before the form'),
            {_key: 'form', type: SYSTEM, text: 'Which?', elicitationResponse: 'This'},
            reply('', {_key: 'ai-2'}),
        ]});
        expect(player.feed).toHaveBeenCalledWith('ai-1', 'Before the form', true);
        expect(lastFeed()).toEqual(['ai-2', '', false]);
    });
});
