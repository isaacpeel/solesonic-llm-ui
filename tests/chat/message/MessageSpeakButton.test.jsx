import {afterEach, describe, expect, it, vi} from 'vitest';
import {cleanup, fireEvent, render, screen} from '@testing-library/react';
import ChatMessage, {AI, USER} from '../../../src/chat/message/ChatMessage.jsx';

const finishedReply = {_key: 'a1', type: AI, text: 'Hello there.', isStreaming: false};
const speakButton = () => screen.queryByRole('button', {name: /Read reply aloud|Stop reading/});

function renderMessage(message, props = {}) {
    const onToggleSpeech = vi.fn();
    render(<ChatMessage message={message} onToggleSpeech={onToggleSpeech} {...props}/>);
    return onToggleSpeech;
}

afterEach(cleanup);

describe('MessageSpeakButton', () => {
    it('reads a finished reply, before the copy button', () => {
        const onToggleSpeech = renderMessage(finishedReply);
        const labels = screen.getAllByRole('button').map((button) => button.getAttribute('aria-label'));

        expect(labels).toEqual(['Read reply aloud', 'Copy message as markdown']);
        fireEvent.click(speakButton());
        expect(onToggleSpeech).toHaveBeenCalledWith(finishedReply);
    });

    it('stops the reply that is being read', () => {
        const onToggleSpeech = renderMessage(finishedReply, {speaking: true});

        fireEvent.click(screen.getByRole('button', {name: 'Stop reading'}));
        expect(onToggleSpeech).toHaveBeenCalledOnce();
    });

    it.each([
        ['a user message', {type: USER}],
        ['a streaming reply', {isStreaming: true}],
        ['a reply of only code', {text: '```js\nrun();\n```'}],
        ['a system notice', {systemGenerated: true}],
        ['the welcome message', {ephemeral: true}],
    ])('is not on %s', (_, overrides) => {
        renderMessage({...finishedReply, ...overrides});
        expect(speakButton()).toBeNull();
    });

    it('is not shown where speech is not available', () => {
        renderMessage(finishedReply, {onToggleSpeech: undefined});
        expect(speakButton()).toBeNull();
    });
});
