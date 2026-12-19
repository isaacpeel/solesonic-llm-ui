import {describe, it, expect, vi, afterEach} from 'vitest';
import {createRef} from 'react';
import {render, fireEvent} from '@testing-library/react';
import MessageComposer from '../../src/chat/composer/MessageComposer.jsx';

function renderComposer(props = {}) {
    return render(
        <MessageComposer
            inputRef={createRef()}
            inputValue="hello"
            onInputChange={vi.fn()}
            onSubmit={vi.fn().mockResolvedValue(true)}
            canSubmit={true}
            {...props}
        />
    );
}

afterEach(() => {
    vi.clearAllMocks();
});

describe('MessageComposer', () => {
    it('renders a plain input row with no attach button by default', () => {
        const {container} = renderComposer();

        expect(container.querySelector('.chat-input-row .chat-text-input')).not.toBeNull();
        expect(container.querySelector('.composer-attach-button')).toBeNull();
        expect(container.querySelector('.composer-popovers')).toBeNull();
    });

    it('submits on Enter but not on Shift+Enter', () => {
        const onSubmit = vi.fn().mockResolvedValue(true);
        const {container} = renderComposer({onSubmit});
        const textarea = container.querySelector('.chat-text-input');

        fireEvent.keyDown(textarea, {key: 'Enter', shiftKey: true});
        expect(onSubmit).not.toHaveBeenCalled();

        fireEvent.keyDown(textarea, {key: 'Enter'});
        expect(onSubmit).toHaveBeenCalledTimes(1);
    });

    it('does not submit when it cannot', () => {
        const onSubmit = vi.fn().mockResolvedValue(true);
        const {container} = renderComposer({onSubmit, canSubmit: false});

        fireEvent.keyDown(container.querySelector('.chat-text-input'), {key: 'Enter'});
        fireEvent.click(container.querySelector('.composer-send-button'));

        expect(onSubmit).not.toHaveBeenCalled();
        expect(container.querySelector('.composer-send-button').disabled).toBe(true);
    });

    it('lets a key handler claim a key before submission', () => {
        const onSubmit = vi.fn().mockResolvedValue(true);
        const {container} = renderComposer({onSubmit, onKeyDown: () => true});

        fireEvent.keyDown(container.querySelector('.chat-text-input'), {key: 'Enter'});

        expect(onSubmit).not.toHaveBeenCalled();
    });

    it('shows stop in place of send on request, with no loading dots', () => {
        const onStop = vi.fn();
        const {container} = renderComposer({onStop, showSend: false});

        fireEvent.click(container.querySelector('.composer-stop-button'));

        expect(onStop).toHaveBeenCalledTimes(1);
        expect(container.querySelector('.composer-send-button')).toBeNull();
        expect(container.querySelector('.dots-loader')).toBeNull();
    });

    it('labels the send button as the caller asks', () => {
        const {container} = renderComposer({sendLabel: 'Queue message'});

        expect(container.querySelector('.composer-send-button').getAttribute('aria-label')).toBe('Queue message');
    });
});

describe('MessageComposer focus', () => {
    const originalMatchMedia = window.matchMedia;

    afterEach(() => {
        window.matchMedia = originalMatchMedia;
    });

    function mockMobile(matches) {
        window.matchMedia = vi.fn().mockImplementation((query) => ({
            matches,
            media: query,
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
            addListener: vi.fn(),
            removeListener: vi.fn(),
        }));
    }

    it('never focuses the input on its own when it mounts on a desktop', () => {
        mockMobile(false);
        const {container} = renderComposer();

        expect(document.activeElement).not.toBe(container.querySelector('.chat-text-input'));
    });

    it('never focuses the input on its own when it re-renders or its text changes', () => {
        mockMobile(false);
        const inputRef = createRef();
        const {container, rerender} = renderComposer({inputRef});

        rerender(<MessageComposer inputRef={inputRef} inputValue="hello again" onInputChange={vi.fn()}
                                  onSubmit={vi.fn().mockResolvedValue(true)} canSubmit={true}/>);
        rerender(<MessageComposer inputRef={inputRef} inputValue="hello again" onInputChange={vi.fn()}
                                  onSubmit={vi.fn().mockResolvedValue(true)} canSubmit={true} loading={true}/>);

        expect(document.activeElement).not.toBe(container.querySelector('.chat-text-input'));
    });

    it('hands focus back to the input when the picker the user opened closes', () => {
        mockMobile(false);
        const inputRef = createRef();
        const {container, rerender} = renderComposer({inputRef, focusSuppressed: true});

        rerender(<MessageComposer inputRef={inputRef} inputValue="hello" onInputChange={vi.fn()}
                                  onSubmit={vi.fn().mockResolvedValue(true)} canSubmit={true} focusSuppressed={false}/>);

        expect(document.activeElement).toBe(container.querySelector('.chat-text-input'));
    });

    it('does not focus the input on a phone, so the keyboard stays closed until the user taps it', () => {
        mockMobile(true);
        const {container} = renderComposer();

        expect(document.activeElement).not.toBe(container.querySelector('.chat-text-input'));
    });
});
