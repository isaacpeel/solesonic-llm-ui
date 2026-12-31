import {describe, it, expect, vi, beforeEach, afterEach} from 'vitest';
import {render, screen, fireEvent, waitFor} from '@testing-library/react';
import ChatMessage from '../../src/chat/message/ChatMessage.jsx';

function buildMessage(overrides) {
    return {
        type: 'ASSISTANT',
        text: '',
        _key: 'msg-1',
        isStreaming: false,
        notifications: [],
        ...overrides,
    };
}


describe('ChatMessage', () => {
    describe('message type rendering', () => {
        it('renders USER message with USER type class', () => {
            const {container} = render(<ChatMessage message={buildMessage({type: 'USER', text: 'Hello'})}/>);
            expect(container.querySelector('.chat-message-container.USER')).not.toBeNull();
        });

        it('does not mark USER messages with the info status role', () => {
            const {container} = render(<ChatMessage message={buildMessage({type: 'USER', text: 'Hello'})}/>);
            expect(container.querySelector('[role="status"]')).toBeNull();
        });

        it('renders AI message with ASSISTANT type class', () => {
            const {container} = render(<ChatMessage message={buildMessage({type: 'ASSISTANT', text: 'Hi there'})}/>);
            expect(container.querySelector('.chat-message-container.ASSISTANT')).not.toBeNull();
        });

        it('does not mark plain AI messages with the info status role', () => {
            const {container} = render(<ChatMessage message={buildMessage({type: 'ASSISTANT', text: 'Hi'})}/>);
            expect(container.querySelector('[role="status"]')).toBeNull();
        });

        it('renders SYSTEM message with SYSTEM type class', () => {
            const {container} = render(<ChatMessage message={buildMessage({type: 'SYSTEM', text: 'System info'})}/>);
            expect(container.querySelector('.chat-message-container.SYSTEM')).not.toBeNull();
        });

        it('marks SYSTEM messages with the info status role', () => {
            const {container} = render(<ChatMessage message={buildMessage({type: 'SYSTEM', text: 'System info'})}/>);
            expect(container.querySelector('[role="status"]')).not.toBeNull();
        });

        it('renders ERROR message with ERROR type class', () => {
            const {container} = render(<ChatMessage message={buildMessage({type: 'ERROR', text: 'The model timed out.'})}/>);
            expect(container.querySelector('.chat-message-container.ERROR')).not.toBeNull();
        });

        it('marks ERROR messages with the alert role', () => {
            const {container} = render(<ChatMessage message={buildMessage({type: 'ERROR', text: 'The model timed out.'})}/>);
            const alertElement = container.querySelector('[role="alert"]');
            expect(alertElement).not.toBeNull();
            expect(alertElement.getAttribute('aria-label')).toBe('Error message');
        });

        it('renders an error header alongside the message text', () => {
            const {container} = render(<ChatMessage message={buildMessage({type: 'ERROR', text: 'The model timed out.'})}/>);
            expect(container.querySelector('.message-error-header')).not.toBeNull();
            expect(screen.getByText('The model timed out.')).toBeDefined();
        });
    });

    describe('placeholder', () => {
        it('shows "Thinking" when AI message is streaming with no text, notifications or tool calls', () => {
            render(<ChatMessage message={buildMessage({type: 'ASSISTANT', text: '', isStreaming: true})}/>);
            expect(screen.getByText('Thinking')).toBeDefined();
        });

        it('shows the tool activity instead of the placeholder once a tool is running', () => {
            render(<ChatMessage message={buildMessage({
                type: 'ASSISTANT',
                text: '',
                isStreaming: true,
                toolCalls: [{toolCallId: 't1', name: 'web_search', arguments: '{"query":"denver"}', status: 'running', startedAt: Date.now(), durationMs: null}],
            })}/>);

            expect(screen.queryByText('Thinking')).toBeNull();
            expect(screen.getByRole('button', {name: /Running web_search/})).toBeDefined();
            expect(screen.getByText('{"query":"denver"}')).toBeDefined();
        });

        it('collapses finished tool activity to a summary that expands on demand', () => {
            render(<ChatMessage message={buildMessage({
                text: 'the answer',
                toolCalls: [
                    {toolCallId: 't1', name: 'web_search', arguments: null, status: 'ok', startedAt: 0, durationMs: 15800},
                    {toolCallId: 't2', name: 'web_extract', arguments: null, status: 'error', startedAt: 0, durationMs: 4100},
                ],
            })}/>);

            const summary = screen.getByRole('button', {name: '2 tool calls · 19.9s · 1 failed'});
            expect(summary.getAttribute('aria-expanded')).toBe('false');
            expect(screen.queryByText('web_search')).toBeNull();

            fireEvent.click(summary);

            expect(screen.getByText('web_search')).toBeDefined();
            expect(screen.getByText('failed · 4.1s')).toBeDefined();
        });

        it('does not show placeholder when text is present', () => {
            render(<ChatMessage message={buildMessage({type: 'ASSISTANT', text: 'Some text', isStreaming: true})}/>);
            expect(screen.queryByText('Thinking')).toBeNull();
        });

        it('does not show placeholder when notifications are present', () => {
            render(<ChatMessage message={buildMessage({
                type: 'ASSISTANT',
                text: '',
                isStreaming: true,
                notifications: ['Step 1'],
            })}/>);
            expect(screen.queryByText('Thinking')).toBeNull();
        });
    });

    describe('elicitation response', () => {
        it('renders elicitation response container with SYSTEM class', () => {
            const {container} = render(<ChatMessage message={buildMessage({
                type: 'SYSTEM',
                text: 'Do you accept?',
                elicitationResponse: 'accept',
            })}/>);
            expect(container.querySelector('.elicitation-resolved')).not.toBeNull();
        });

        it('applies positive badge modifier for "accept"', () => {
            const {container} = render(<ChatMessage message={buildMessage({
                type: 'SYSTEM',
                text: 'Do you accept?',
                elicitationResponse: 'accept',
            })}/>);
            expect(container.querySelector('.elicitation-resolved-badge--positive')).not.toBeNull();
        });

        it('applies positive badge modifier for "yes"', () => {
            const {container} = render(<ChatMessage message={buildMessage({
                type: 'SYSTEM',
                text: 'Continue?',
                elicitationResponse: 'yes',
            })}/>);
            expect(container.querySelector('.elicitation-resolved-badge--positive')).not.toBeNull();
        });

        it('applies negative badge modifier for "decline"', () => {
            const {container} = render(<ChatMessage message={buildMessage({
                type: 'SYSTEM',
                text: 'Do you accept?',
                elicitationResponse: 'decline',
            })}/>);
            expect(container.querySelector('.elicitation-resolved-badge--negative')).not.toBeNull();
        });

        it('applies negative badge modifier for "no"', () => {
            const {container} = render(<ChatMessage message={buildMessage({
                type: 'SYSTEM',
                text: 'Continue?',
                elicitationResponse: 'no',
            })}/>);
            expect(container.querySelector('.elicitation-resolved-badge--negative')).not.toBeNull();
        });

        it('applies neutral badge modifier for unknown response', () => {
            const {container} = render(<ChatMessage message={buildMessage({
                type: 'SYSTEM',
                text: 'Question?',
                elicitationResponse: 'maybe',
            })}/>);
            expect(container.querySelector('.elicitation-resolved-badge--neutral')).not.toBeNull();
        });

        it('capitalises the first letter of the response', () => {
            render(<ChatMessage message={buildMessage({
                type: 'SYSTEM',
                text: 'Question?',
                elicitationResponse: 'accept',
            })}/>);
            expect(screen.getByText('✓ Accept')).toBeDefined();
        });

        it('keeps the capitals of names inside a form summary', () => {
            render(<ChatMessage message={buildMessage({
                type: 'SYSTEM',
                text: 'Who is playing?',
                elicitationResponse: 'The whole show, Alex, Jo vs Sam, Kim',
            })}/>);
            expect(screen.getByText('✓ The whole show, Alex, Jo vs Sam, Kim')).toBeDefined();
        });

        it('keeps a typed-instead badge neutral', () => {
            const {container} = render(<ChatMessage message={buildMessage({
                type: 'SYSTEM',
                text: 'Face-off: who buzzed in first?',
                elicitationResponse: 'Typed instead',
            })}/>);
            expect(container.querySelector('.elicitation-resolved-badge--neutral')).not.toBeNull();
        });

        it('renders the question text', () => {
            render(<ChatMessage message={buildMessage({
                type: 'SYSTEM',
                text: 'Do you agree?',
                elicitationResponse: 'yes',
            })}/>);
            expect(screen.getByText('Do you agree?')).toBeDefined();
        });
    });

    describe('notification log', () => {
        it('renders notification log for AI messages with notifications', () => {
            const {container} = render(<ChatMessage message={buildMessage({
                type: 'ASSISTANT',
                text: 'Done',
                isStreaming: false,
                notifications: ['Step 1'],
            })}/>);
            expect(container.querySelector('.tool-activity')).not.toBeNull();
        });

        it('does not render notification log for USER messages', () => {
            const {container} = render(<ChatMessage message={buildMessage({
                type: 'USER',
                text: 'Hello',
                notifications: ['Step 1'],
            })}/>);
            expect(container.querySelector('.tool-activity')).toBeNull();
        });

        it('does not render notification log for elicitation messages', () => {
            const {container} = render(<ChatMessage message={buildMessage({
                type: 'SYSTEM',
                text: 'Do you accept?',
                elicitationResponse: 'yes',
                notifications: ['Step 1'],
            })}/>);
            expect(container.querySelector('.tool-activity')).toBeNull();
        });
    });

    describe('markdown body', () => {
        it('renders message text in a markdown-body container', () => {
            const {container} = render(<ChatMessage message={buildMessage({
                type: 'ASSISTANT',
                text: 'Hello **world**',
                isStreaming: false,
            })}/>);
            expect(container.querySelector('.markdown-body')).not.toBeNull();
        });

        it('renders links with target="_blank" and rel="noopener noreferrer"', () => {
            const {container} = render(<ChatMessage message={buildMessage({
                type: 'ASSISTANT',
                text: '[click here](https://example.com)',
                isStreaming: false,
            })}/>);
            const anchor = container.querySelector('a');
            expect(anchor).not.toBeNull();
            expect(anchor.getAttribute('target')).toBe('_blank');
            expect(anchor.getAttribute('rel')).toBe('noopener noreferrer');
        });
    });

    describe('attachments', () => {
        it('renders an attachment strip on a USER message', () => {
            const {container} = render(<ChatMessage message={buildMessage({
                type: 'USER',
                text: 'look at this',
                attachments: [{id: 'a1', fileName: 'one.png', localObjectUrl: 'blob:local-1'}],
            })}/>);

            expect(container.querySelector('.message-attachments')).not.toBeNull();
            expect(screen.getByAltText('one.png')).toBeTruthy();
        });

        it('renders no strip on an ASSISTANT message even when it carries attachments', () => {
            const {container} = render(<ChatMessage message={buildMessage({
                type: 'ASSISTANT',
                text: 'here is my answer',
                attachments: [{id: 'a1', fileName: 'one.png', localObjectUrl: 'blob:local-1'}],
            })}/>);

            expect(container.querySelector('.message-attachments')).toBeNull();
        });

        it('renders no strip for an empty or missing attachments array', () => {
            const {container: emptyContainer} = render(<ChatMessage message={buildMessage({
                type: 'USER',
                text: 'plain',
                attachments: [],
            })}/>);
            expect(emptyContainer.querySelector('.message-attachments')).toBeNull();

            const {container: missingContainer} = render(<ChatMessage message={buildMessage({
                type: 'USER',
                text: 'plain',
            })}/>);
            expect(missingContainer.querySelector('.message-attachments')).toBeNull();
        });

        it('warns on an assistant turn whose vision step was never confirmed', () => {
            const {container} = render(<ChatMessage message={buildMessage({
                text: 'I am not sure which flowers you mean.',
                visionStepUnconfirmed: true,
            })}/>);

            expect(container.querySelector('.message-vision-unconfirmed')).not.toBeNull();
        });

        it('renders no vision warning on a confirmed turn or on a USER message', () => {
            const {container: confirmedContainer} = render(<ChatMessage message={buildMessage({
                text: 'Those are hydrangeas.',
                visionStepUnconfirmed: false,
            })}/>);
            expect(confirmedContainer.querySelector('.message-vision-unconfirmed')).toBeNull();

            const {container: userContainer} = render(<ChatMessage message={buildMessage({
                type: 'USER',
                text: 'what are these',
                visionStepUnconfirmed: true,
            })}/>);
            expect(userContainer.querySelector('.message-vision-unconfirmed')).toBeNull();
        });

        it('renders the message text alongside its attachments', () => {
            render(<ChatMessage message={buildMessage({
                type: 'USER',
                text: 'what is wrong here',
                attachments: [{id: 'a1', fileName: 'one.png', localObjectUrl: 'blob:local-1'}],
            })}/>);

            expect(screen.getByText('what is wrong here')).toBeTruthy();
            expect(screen.getByAltText('one.png')).toBeTruthy();
        });
    });

    describe('model name', () => {
        const finishedReply = () => buildMessage({
            text: 'the answer',
            model: 'auto',
            responseMetadata: {routedModel: 'qwen3.5-9b', tokensPerSecond: 222.27},
        });

        it('shows the routed model and floored tok/s on an earlier reply', () => {
            const modelLabel = (id) => ({'qwen3.5-9b': 'Qwen 3.5'}[id]);
            const {container} = render(<ChatMessage modelLabel={modelLabel} message={buildMessage({
                text: 'the answer',
                responseMetadata: {routedModel: 'qwen3.5-9b', tokensPerSecond: 222.27},
            })}/>);

            expect(container.querySelector('.message-model-name').textContent).toBe('Qwen 3.5');
            expect(container.querySelector('.message-actions .message-response-metadata').textContent).toBe('222.2 tok/s');
        });

        it('shows no rate on an earlier reply the API gave none for', () => {
            const {container} = render(<ChatMessage message={buildMessage({text: 'the answer', responseMetadata: {}})}/>);

            expect(container.querySelector('.message-response-metadata')).toBeNull();
            expect(container.querySelector('.message-actions button')).not.toBeNull();
        });

        it('leaves the model and tok/s off the newest reply, which the composer shows', () => {
            const {container} = render(<ChatMessage isLatestResponse message={finishedReply()}/>);

            expect(container.querySelector('.message-model-name')).toBeNull();
            expect(container.querySelector('.message-response-metadata')).toBeNull();
            expect(container.querySelector('.message-actions .message-copy-button, .message-actions button')).not.toBeNull();
        });

        it('shows no model when neither field carries one', () => {
            const {container} = render(<ChatMessage message={buildMessage({text: 'the answer'})}/>);

            expect(container.querySelector('.message-model-name')).toBeNull();
        });

        it('labels the assistant and the sender above each message', () => {
            const {container: assistant} = render(<ChatMessage message={buildMessage({text: 'the answer'})}/>);
            expect(assistant.querySelector('.message-sender').textContent).toBe('Izzy-Bot');

            const {container: agent} = render(<ChatMessage assistantLabel="Family Feud" message={buildMessage({text: 'the answer'})}/>);
            expect(agent.querySelector('.message-sender').textContent).toBe('Family Feud');

            const {container: mine} = render(<ChatMessage message={buildMessage({type: 'USER', text: 'hi'})}/>);
            expect(mine.querySelector('.message-sender').textContent).toBe('You');

            const {container: theirs} = render(<ChatMessage senderLabel="Sam" message={buildMessage({type: 'USER', text: 'hi'})}/>);
            expect(theirs.querySelector('.message-sender').textContent).toBe('Sam');
        });

        it('does not label user messages with a model', () => {
            const modelLabel = vi.fn((id) => `label for ${id}`);
            const {container} = render(<ChatMessage modelLabel={modelLabel} message={buildMessage({
                type: 'USER',
                text: 'hi',
                model: 'large',
            })}/>);

            expect(container.querySelector('.message-model-name')).toBeNull();
            expect(modelLabel).not.toHaveBeenCalled();
        });
    });

    describe('slash command badge', () => {
        it('renders only the badge for a bare command with no argument', () => {
            const {container} = render(<ChatMessage message={buildMessage({
                type: 'USER',
                text: '',
                commands: ['summarize'],
            })}/>);

            expect(container.querySelector('.user-message-command-badge').textContent).toBe('/summarize');
            expect(container.querySelector('.markdown-body')).toBeNull();
        });

        it('renders the badge above the command argument', () => {
            const {container} = render(<ChatMessage message={buildMessage({
                type: 'USER',
                text: 'pricing/q3',
                commands: ['summarize'],
            })}/>);

            expect(container.querySelector('.user-message-command-badge').textContent).toBe('/summarize');
            expect(screen.getByText('pricing/q3')).toBeTruthy();
        });

        it('renders no badge on a USER message without commands', () => {
            const {container} = render(<ChatMessage message={buildMessage({
                type: 'USER',
                text: 'hello',
                commands: [],
            })}/>);

            expect(container.querySelector('.user-message-command-badge')).toBeNull();
        });

        it('renders no badge on an ASSISTANT message carrying commands', () => {
            const {container} = render(<ChatMessage message={buildMessage({
                text: 'Here is the summary.',
                commands: ['summarize'],
            })}/>);

            expect(container.querySelector('.user-message-command-badge')).toBeNull();
        });
    });

    describe('copy button', () => {
        let writeText;
        let originalClipboardDescriptor;

        beforeEach(() => {
            writeText = vi.fn().mockResolvedValue(undefined);
            originalClipboardDescriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
            Object.defineProperty(navigator, 'clipboard', {value: {writeText}, configurable: true});
        });

        afterEach(() => {
            if (originalClipboardDescriptor) {
                Object.defineProperty(navigator, 'clipboard', originalClipboardDescriptor);
                return;
            }

            delete navigator.clipboard;
        });

        it('renders on a finished ASSISTANT message', () => {
            const {container} = render(<ChatMessage message={buildMessage({text: 'the answer'})}/>);
            expect(container.querySelector('.message-copy-button')).not.toBeNull();
        });

        it('renders in an action row beneath the card', () => {
            const {container} = render(<ChatMessage message={buildMessage({text: 'the answer'})}/>);

            const wrapper = container.querySelector('.message-with-actions');
            expect(wrapper).not.toBeNull();
            expect(wrapper.querySelector('.message-actions .message-copy-button')).not.toBeNull();
            /* The row must follow the card, not precede it. */
            expect(wrapper.children[0].querySelector(':scope > .message')).not.toBeNull();
            expect(wrapper.children[1].classList.contains('message-actions')).toBe(true);
        });

        /* The footer no longer waits for hover or a tap — it renders with the message. */
        it('renders the action row without requiring hover or a click', () => {
            const {container} = render(<ChatMessage message={buildMessage({text: 'the answer'})}/>);

            const wrapper = container.querySelector('.message-with-actions');
            expect(wrapper.querySelector('.message-actions .message-copy-button')).not.toBeNull();
        });

        it('keeps the action row rendered after the pointer leaves the message', async () => {
            const {container} = render(<ChatMessage message={buildMessage({text: 'the answer'})}/>);

            const wrapper = container.querySelector('.message-with-actions');
            fireEvent.click(wrapper.querySelector('.message-copy-button'));

            await waitFor(() => expect(wrapper.querySelector('.message-copy-button--copied')).not.toBeNull());

            fireEvent.mouseLeave(wrapper);

            expect(wrapper.querySelector('.message-actions .message-copy-button')).not.toBeNull();
        });

        it('does not render a timestamp beside the copy button', () => {
            const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
            const {container} = render(<ChatMessage message={buildMessage({
                text: 'the answer',
                timestamp: twoDaysAgo,
            })}/>);

            expect(container.querySelector('.message-actions .message-timestamp')).toBeNull();
        });

        /* An unparseable or absent stamp must leave the copy button alone, not print "Invalid Date". */
        it('renders no timestamp when the message carries none', () => {
            const {container} = render(<ChatMessage message={buildMessage({text: 'the answer'})}/>);

            expect(container.querySelector('.message-timestamp')).toBeNull();
            expect(container.querySelector('.message-copy-button')).not.toBeNull();
        });

        it('leaves messages with no copy action unwrapped', () => {
            const {container} = render(<ChatMessage message={buildMessage({
                type: 'USER',
                text: 'my question',
            })}/>);

            expect(container.querySelector('.message-with-actions')).toBeNull();
            expect(container.querySelector('.message')).not.toBeNull();
        });

        it('does not render while the answer is still streaming', () => {
            const {container} = render(<ChatMessage message={buildMessage({
                text: 'partial',
                isStreaming: true,
            })}/>);

            expect(container.querySelector('.message-copy-button')).toBeNull();
        });

        it('does not render on USER, SYSTEM or elicitation messages', () => {
            const {container: userContainer} = render(<ChatMessage message={buildMessage({
                type: 'USER',
                text: 'my question',
            })}/>);
            expect(userContainer.querySelector('.message-copy-button')).toBeNull();

            const {container: systemContainer} = render(<ChatMessage message={buildMessage({
                type: 'SYSTEM',
                text: 'system info',
            })}/>);
            expect(systemContainer.querySelector('.message-copy-button')).toBeNull();

            const {container: elicitationContainer} = render(<ChatMessage message={buildMessage({
                text: 'Do you accept?',
                elicitationResponse: 'accept',
            })}/>);
            expect(elicitationContainer.querySelector('.message-copy-button')).toBeNull();
        });

        it('does not render on an answer with no text', () => {
            const {container} = render(<ChatMessage message={buildMessage({
                text: '   ',
                notifications: ['Step 1'],
            })}/>);

            expect(container.querySelector('.message-copy-button')).toBeNull();
        });

        /* The welcome greeting is client-side filler with no timestamp — no action row at all. */
        it('does not render the action row on an ephemeral message', () => {
            const {container} = render(<ChatMessage message={buildMessage({
                text: 'Hi! How can I assist you today?',
                ephemeral: true,
            })}/>);

            expect(container.querySelector('.message-with-actions')).toBeNull();
            expect(container.querySelector('.message-actions')).toBeNull();
            expect(container.querySelector('.message-copy-button')).toBeNull();
        });

        /* The bubble shows rendered HTML; the clipboard must get the markdown behind it. */
        it('copies the raw markdown rather than the rendered text', async () => {
            const markdown = '## Heading\n\n- one\n- two\n\n`code`';
            const {container} = render(<ChatMessage message={buildMessage({text: markdown})}/>);

            fireEvent.click(container.querySelector('.message-copy-button'));

            await waitFor(() => expect(writeText).toHaveBeenCalledWith(markdown));
        });

        /* Floors rather than rounds: 144.09 must read 144.0, not 144.1. */
        it('confirms on the button once the copy resolves', async () => {
            const {container} = render(<ChatMessage message={buildMessage({text: 'the answer'})}/>);

            fireEvent.click(container.querySelector('.message-copy-button'));

            await waitFor(() => expect(container.querySelector('.message-copy-button--copied')).not.toBeNull());
        });

        it('leaves the button unconfirmed when the clipboard write rejects', async () => {
            writeText.mockRejectedValue(new Error('denied'));
            const {container} = render(<ChatMessage message={buildMessage({text: 'the answer'})}/>);

            fireEvent.click(container.querySelector('.message-copy-button'));

            await waitFor(() => expect(writeText).toHaveBeenCalled());
            expect(container.querySelector('.message-copy-button--copied')).toBeNull();
        });
    });
});

describe('ChatMessage trace link', () => {
    const TRACE_ID = '0f62dc07eedbceba0def93c375d32671';
    const traceLink = () => screen.queryByRole('link', {name: 'Open trace in HyperDX'});
    const renderMessage = (overrides, props) => render(
        <ChatMessage message={buildMessage({text: 'the answer', traceId: TRACE_ID, ...overrides})} showTraceLink {...props}/>);

    beforeEach(() => {
        vi.stubEnv('VITE_HYPERDX_APP_URL', 'https://logs.example.com');
    });

    afterEach(() => {
        vi.unstubAllEnvs();
    });

    it('opens the trace of a finished reply in a new tab without an opener or referrer', () => {
        renderMessage();

        expect(traceLink().getAttribute('href')).toBe(`https://logs.example.com/trace/${TRACE_ID}?source=Traces`);
        expect(traceLink().getAttribute('target')).toBe('_blank');
        expect(traceLink().getAttribute('rel')).toBe('noopener noreferrer');
    });

    it('is off unless the screen turns it on', () => {
        renderMessage({}, {showTraceLink: undefined});

        expect(traceLink()).toBeNull();
    });

    it('shows on a finished reply that has no text', () => {
        const {container} = renderMessage({text: '', notifications: ['Drawing']});

        expect(traceLink()).not.toBeNull();
        expect(container.querySelector('.message-copy-button')).toBeNull();
    });

    it.each([
        ['a streaming reply', {isStreaming: true}],
        ['the welcome message', {ephemeral: true}],
        ['a user message', {type: 'USER'}],
        ['a system message', {type: 'SYSTEM'}],
        ['an answered prompt', {elicitationResponse: 'accept'}],
        ['the notice of a cancelled turn', {systemGenerated: true}],
        ['a reply without a trace id', {traceId: null}],
    ])('does not show on %s', (_, overrides) => {
        renderMessage(overrides);

        expect(traceLink()).toBeNull();
    });

    it('does not show, and leaves no empty footer, without the HyperDX address', () => {
        vi.stubEnv('VITE_HYPERDX_APP_URL', '');
        const {container} = renderMessage({type: 'ERROR'});

        expect(traceLink()).toBeNull();
        expect(container.querySelector('.message-actions')).toBeNull();
    });

    it('is the only thing in the footer of a failed turn', () => {
        const {container} = renderMessage({type: 'ERROR', messageId: 'error-1'}, {onDelete: vi.fn()});

        expect(traceLink()).not.toBeNull();
        expect(container.querySelectorAll('.message-actions-buttons > *')).toHaveLength(1);
    });

    it('leaves an error with no trace without a footer', () => {
        const {container} = renderMessage({type: 'ERROR', traceId: undefined});

        expect(container.querySelector('.message-actions')).toBeNull();
    });
});

describe('ChatMessage Analyze button', () => {
    const failure = {
        type: 'ERROR', text: 'An unexpected error occurred. Please try again.', _key: 'error-1',
        code: 'internal', occurredAt: '2026-11-05T17:27:20.138Z', analyzable: true, failedCommands: [],
    };

    it('is offered on an analyzable error when the handler is given', async () => {
        const onAnalyzeError = vi.fn().mockResolvedValue(true);
        const {rerender} = render(<ChatMessage message={failure} onAnalyzeError={onAnalyzeError}/>);

        fireEvent.click(screen.getByRole('button', {name: 'Analyze this error'}));

        expect(onAnalyzeError).toHaveBeenCalledWith(failure);
        await waitFor(() => expect(screen.getByRole('button', {name: 'Analyze this error'}).textContent).toBe('Analyzing…'));
        rerender(<ChatMessage message={failure} onAnalyzeError={onAnalyzeError} analyzeBusy/>);
        expect(screen.getByRole('button', {name: 'Analyze this error'}).textContent).toBe('Analyzing…');
        expect(screen.getByRole('button', {name: 'Analyze this error'}).disabled).toBe(true);

        rerender(<ChatMessage message={failure} onAnalyzeError={onAnalyzeError} analyzeBusy={false}/>);
        await waitFor(() => expect(screen.queryByRole('button', {name: 'Analyze this error'})).toBeNull());
    });

    it('comes back when the request was not sent', async () => {
        const onAnalyzeError = vi.fn().mockResolvedValue(false);
        render(<ChatMessage message={failure} onAnalyzeError={onAnalyzeError}/>);

        fireEvent.click(screen.getByRole('button', {name: 'Analyze this error'}));

        await waitFor(() => expect(screen.getByRole('button', {name: 'Analyze this error'}).textContent).toBe('Analyze'));
    });

    it('is disabled while another turn is running', () => {
        render(<ChatMessage message={failure} onAnalyzeError={vi.fn()} analyzeBusy/>);

        expect(screen.getByRole('button', {name: 'Analyze this error'}).disabled).toBe(true);
    });

    it('is not offered without a handler, for other codes, or for a failed /logs turn', () => {
        const {rerender} = render(<ChatMessage message={failure}/>);
        expect(screen.queryByRole('button', {name: 'Analyze this error'})).toBeNull();

        rerender(<ChatMessage message={{...failure, analyzable: false}} onAnalyzeError={vi.fn()}/>);
        expect(screen.queryByRole('button', {name: 'Analyze this error'})).toBeNull();

        rerender(<ChatMessage message={{...failure, failedCommands: ['logs']}} onAnalyzeError={vi.fn()}/>);
        expect(screen.queryByRole('button', {name: 'Analyze this error'})).toBeNull();

        rerender(<ChatMessage message={{...failure, type: 'ASSISTANT'}} onAnalyzeError={vi.fn()}/>);
        expect(screen.queryByRole('button', {name: 'Analyze this error'})).toBeNull();
    });

    it('sits under the error text', () => {
        const {container} = render(<ChatMessage message={failure} onAnalyzeError={vi.fn()}/>);
        const text = container.querySelector('.markdown-body');
        const button = screen.getByRole('button', {name: 'Analyze this error'});

        expect(text.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });
});

describe('Delete message', () => {
    const deleteButton = () => screen.queryByRole('button', {name: 'Delete message'});

    it.each(['USER', 'ASSISTANT'])('is offered on a saved %s message and hands back that message', (type) => {
        const onDelete = vi.fn();
        const message = buildMessage({type, text: 'Hello', messageId: 'message-1'});

        render(<ChatMessage message={message} onDelete={onDelete}/>);
        fireEvent.click(deleteButton());

        expect(onDelete).toHaveBeenCalledWith(message);
    });

    it('is offered on a reply that is only an image', () => {
        const message = buildMessage({messageId: 'message-1', generatedImages: [{id: 'image-1', url: '/images/image-1'}]});

        render(<ChatMessage message={message} onDelete={vi.fn()}/>);

        expect(deleteButton()).not.toBeNull();
        expect(screen.queryByRole('button', {name: 'Copy message as markdown'})).toBeNull();
    });

    it('is not offered without a handler', () => {
        render(<ChatMessage message={buildMessage({text: 'Hello', messageId: 'message-1'})}/>);

        expect(deleteButton()).toBeNull();
    });

    it('is not offered while a turn is running', () => {
        render(<ChatMessage message={buildMessage({text: 'Hello', messageId: 'message-1'})} onDelete={vi.fn()} deleteBusy/>);

        expect(deleteButton()).toBeNull();
    });

    it.each([
        ['has no message id', {type: 'USER', messageId: undefined}],
        ['is streaming', {isStreaming: true}],
        ['is the welcome message', {ephemeral: true}],
        ['is a system message', {type: 'SYSTEM'}],
        ['is an error', {type: 'ERROR'}],
        ['is an answered prompt', {type: 'SYSTEM', elicitationResponse: 'accept'}],
        ['records a cancelled turn', {systemGenerated: true}],
    ])('is not offered on a message that %s', (_description, overrides) => {
        render(<ChatMessage message={buildMessage({text: 'Hello', messageId: 'message-1', ...overrides})} onDelete={vi.fn()}/>);

        expect(deleteButton()).toBeNull();
    });
});

describe('Swiping a message left', () => {
    const swipe = (element, points) => {
        const [start, ...moves] = points.map(([clientX, clientY]) => ({touches: [{clientX, clientY}]}));
        fireEvent.touchStart(element, start);
        moves.forEach((move) => fireEvent.touchMove(element, move));
        fireEvent.touchEnd(element, {touches: []});
    };

    const renderDeletable = (props = {}) => {
        const onDelete = vi.fn();
        const message = buildMessage({text: 'Hello', messageId: 'message-1'});
        render(<ChatMessage message={message} onDelete={onDelete} {...props}/>);

        return {onDelete, message, text: screen.getByText('Hello')};
    };

    it('asks to delete that message', () => {
        const {onDelete, message, text} = renderDeletable();
        swipe(text, [[300, 100], [270, 102], [200, 105]]);
        expect(onDelete).toHaveBeenCalledExactlyOnceWith(message);
    });

    it.each([
        ['is too short', [[300, 100], [250, 100]]],
        ['goes right', [[200, 100], [300, 100]]],
        ['starts as a scroll', [[300, 100], [295, 130], [180, 140]]],
        ['is taken back', [[300, 100], [200, 100], [290, 100]]],
    ])('does nothing when the swipe %s', (_description, points) => {
        const {onDelete, text} = renderDeletable();
        swipe(text, points);
        expect(onDelete).not.toHaveBeenCalled();
    });

    it('does nothing while a turn is running', () => {
        const {onDelete, text} = renderDeletable({deleteBusy: true});
        swipe(text, [[300, 100], [200, 100]]);
        expect(onDelete).not.toHaveBeenCalled();
    });

    it('leaves a sideways scroll inside the message alone', () => {
        const {onDelete, text} = renderDeletable();
        text.style.overflowX = 'auto';
        Object.defineProperty(text, 'scrollWidth', {value: 500});
        Object.defineProperty(text, 'clientWidth', {value: 200});
        swipe(text, [[300, 100], [200, 100]]);
        expect(onDelete).not.toHaveBeenCalled();
    });
});
