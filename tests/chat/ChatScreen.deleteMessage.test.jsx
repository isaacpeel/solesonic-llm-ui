import {describe, it, expect, vi, beforeEach} from 'vitest';
import {act, fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import {useRef, useState} from 'react';

const turn = vi.hoisted(() => ({inProgress: false}));

vi.mock('react-toastify', () => ({
    toast: Object.assign(vi.fn(), {success: vi.fn(), error: vi.fn()}),
}));

vi.mock('loglevel', () => ({
    default: {error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn()},
}));

vi.mock('../../src/service/ChatService.js', () => ({
    default: {deleteChatMessage: vi.fn(), findChatDetails: vi.fn(), renameChat: vi.fn()},
}));

vi.mock('../../src/service/SlashCommandService.js', () => ({default: {fetchCommands: vi.fn()}}));

vi.mock('../../src/context/useSharedData.jsx', () => ({useSharedData: vi.fn()}));

vi.mock('../../src/providers/KeycloakProvider.jsx', () => ({useKeycloak: () => ({hasGroup: () => false})}));

vi.mock('../../src/context/useChatTurn.jsx', () => ({
    useChatTurn: () => ({
        turnInProgress: turn.inProgress,
        inputValue: '',
        attachIfInFlight: vi.fn(),
        getSelectedCommandRef: {current: null},
        getMessageTextRef: {current: null},
        soundPlayer: {attachSoundSurface: () => undefined},
        speechPlayer: {activeKey: null, paused: false, blocked: false, stop: () => undefined, toggle: () => undefined, feed: () => undefined, rekey: () => undefined, drop: () => undefined},
    }),
}));

vi.mock('../../src/hooks/useChatUrlSync.js', () => ({default: () => ({clearOpenChat: vi.fn()})}));
vi.mock('../../src/hooks/useAttachmentTray.js', () => ({default: () => ({trayEntries: []})}));
vi.mock('../../src/hooks/useInterestUpdate.js', () => ({default: () => null}));
vi.mock('../../src/hooks/useInterestOffer.js', () => ({default: () => ({})}));
vi.mock('../../src/hooks/usePushPresence.js', () => ({default: () => undefined}));
vi.mock('../../src/hooks/useChatModel.js', () => ({default: () => ({labelFor: (name) => name})}));
vi.mock('../../src/hooks/useCommandAvailable.js', () => ({default: () => false}));
vi.mock('../../src/hooks/useSlashCommands.js', () => ({default: () => ({commandCandidates: []})}));
vi.mock('../../src/hooks/useSlashCommandSelection.js', () => ({default: () => ({})}));
vi.mock('../../src/hooks/useElicitation.js', () => ({default: () => ({})}));
vi.mock('../../src/hooks/useScrollToBottom.js', () => ({default: () => ({scrollContainerRef: {current: null}})}));
vi.mock('../../src/hooks/useKeyboardInset.js', () => ({default: () => 0}));

vi.mock('../../src/chat/header/ChatHeader.jsx', () => ({default: () => null}));
vi.mock('../../src/chat/composer/ChatInput.jsx', () => ({default: () => <textarea aria-label="Composer"/>}));
vi.mock('../../src/chat/SoundBlockedButton.jsx', () => ({default: () => null}));
vi.mock('../../src/interests/InterestOfferBanner.jsx', () => ({default: () => null}));
vi.mock('../../src/interests/NewsUpdateBanner.jsx', () => ({default: () => null}));
vi.mock('../../src/interests/InlineInterestOffer.jsx', () => ({default: () => null}));

import {toast} from 'react-toastify';
import ChatScreen from '../../src/chat/ChatScreen.jsx';
import chatService from '../../src/service/ChatService.js';
import {useSharedData} from '../../src/context/useSharedData.jsx';

const chats = {
    'chat-1': [
        {id: 'message-1', messageType: 'USER', message: 'What is a lighthouse?'},
        {id: 'message-2', messageType: 'ASSISTANT', message: 'A tower with a light.'},
    ],
    'chat-2': [{id: 'message-3', messageType: 'USER', message: 'Another conversation'}],
};

let openChat;

function useFakeSharedData() {
    const [chatId, setChatId] = useState('chat-1');
    const [chatHistory, setChatHistory] = useState([]);
    const adoptedChatIdRef = useRef(null);
    const chatInputRef = useRef(null);
    openChat = setChatId;

    return {chatId, setChatId, chatHistory, setChatHistory, adoptedChatIdRef, chatInputRef, setReloadHistoryTrigger: vi.fn()};
}

async function renderScreen() {
    const view = render(<ChatScreen/>);
    await screen.findByText('What is a lighthouse?');

    return view;
}

const revealedTrash = () => screen.queryByRole('button', {name: 'Permanently delete message'});

function revealTrashFor(text) {
    const container = screen.getByText(text).closest('.chat-message-container');
    fireEvent.click(within(container).getByRole('button', {name: 'Delete message'}));

    return within(container).getByRole('button', {name: 'Permanently delete message'});
}

function swipe(text, fromX, toX) {
    const element = screen.getByText(text);
    fireEvent.touchStart(element, {touches: [{clientX: fromX, clientY: 100}]});
    fireEvent.touchMove(element, {touches: [{clientX: toX, clientY: 104}]});
    fireEvent.touchEnd(element, {touches: []});
}

function confirmDeleting(text) {
    fireEvent.click(revealTrashFor(text));
}

describe('deleting a message from the chat screen', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        turn.inProgress = false;
        useSharedData.mockImplementation(useFakeSharedData);
        chatService.findChatDetails.mockImplementation(async (chatId) => ({chatMessages: chats[chatId]}));
    });

    it('locks open on a left swipe and deletes only when the trash is pressed', async () => {
        chatService.deleteChatMessage.mockResolvedValue(null);
        await renderScreen();

        swipe('A tower with a light.', 300, 200);

        const trash = revealedTrash();
        expect(screen.getByText('A tower with a light.').closest('.message-swipe--open').contains(trash)).toBe(true);
        expect(chatService.deleteChatMessage).not.toHaveBeenCalled();

        fireEvent.click(trash);

        await waitFor(() => expect(screen.queryByText('A tower with a light.')).toBeNull());
        expect(chatService.deleteChatMessage).toHaveBeenCalledWith('chat-1', 'message-2');
    });

    it('is voided by swiping back to the right', async () => {
        await renderScreen();
        swipe('A tower with a light.', 300, 200);

        swipe('A tower with a light.', 200, 280);

        expect(revealedTrash()).toBeNull();
        expect(chatService.deleteChatMessage).not.toHaveBeenCalled();
    });

    it('opens one message at a time', async () => {
        await renderScreen();
        swipe('A tower with a light.', 300, 200);
        swipe('What is a lighthouse?', 300, 200);

        expect(screen.getByText('What is a lighthouse?').closest('.message-swipe--open').contains(revealedTrash())).toBe(true);
    });

    it('is voided by the footer button', async () => {
        await renderScreen();
        revealTrashFor('What is a lighthouse?');

        fireEvent.click(screen.getByRole('button', {name: 'Keep message'}));

        expect(revealedTrash()).toBeNull();
        expect(chatService.deleteChatMessage).not.toHaveBeenCalled();
    });

    it('is voided by Escape', async () => {
        await renderScreen();
        fireEvent.keyDown(revealTrashFor('What is a lighthouse?'), {key: 'Escape'});

        expect(revealedTrash()).toBeNull();
    });

    it('removes only that message and says so on a 204', async () => {
        chatService.deleteChatMessage.mockResolvedValue(null);
        await renderScreen();

        confirmDeleting('What is a lighthouse?');

        await waitFor(() => expect(screen.queryByText('What is a lighthouse?')).toBeNull());
        expect(chatService.deleteChatMessage).toHaveBeenCalledWith('chat-1', 'message-1');
        expect(screen.getByText('A tower with a light.')).toBeTruthy();
        expect(revealedTrash()).toBeNull();
        expect(toast.success).toHaveBeenCalledWith('Message deleted');
        expect(document.activeElement).not.toBe(screen.getByLabelText('Composer'));
    });

    it('removes the message without a notice on a 404', async () => {
        chatService.deleteChatMessage.mockRejectedValue(Object.assign(new Error('404'), {status: 404}));
        await renderScreen();

        confirmDeleting('A tower with a light.');

        await waitFor(() => expect(screen.queryByText('A tower with a light.')).toBeNull());
        expect(toast.success).not.toHaveBeenCalled();
        expect(toast.error).not.toHaveBeenCalled();
    });

    it.each([
        [500, 'Could not delete the message. Please try again.'],
        [409, 'System messages can\'t be deleted.'],
    ])('keeps the message and shows an error on a %i', async (status, notice) => {
        chatService.deleteChatMessage.mockRejectedValue(Object.assign(new Error(String(status)), {status}));
        await renderScreen();

        confirmDeleting('A tower with a light.');

        await waitFor(() => expect(toast.error).toHaveBeenCalledWith(notice));
        expect(screen.getByText('A tower with a light.')).toBeTruthy();
        expect(revealedTrash()).toBeNull();
        expect(toast.success).not.toHaveBeenCalled();
    });

    it('sends one request however often Delete is pressed', async () => {
        chatService.deleteChatMessage.mockReturnValue(new Promise(() => {}));
        await renderScreen();

        const trash = revealTrashFor('What is a lighthouse?');
        fireEvent.click(trash);
        fireEvent.click(trash);

        expect(chatService.deleteChatMessage).toHaveBeenCalledTimes(1);
    });

    it('leaves the chat opened meanwhile alone', async () => {
        let finishDelete;
        chatService.deleteChatMessage.mockReturnValue(new Promise((resolve) => {
            finishDelete = resolve;
        }));
        await renderScreen();
        confirmDeleting('What is a lighthouse?');

        act(() => openChat('chat-2'));
        await screen.findByText('Another conversation');
        expect(revealedTrash()).toBeNull();
        const trash = revealTrashFor('Another conversation');

        await act(async () => finishDelete(null));

        expect(trash.disabled).toBe(false);
        expect(revealedTrash()).toBe(trash);
        expect(screen.getAllByText('Another conversation').length).toBeGreaterThan(0);
    });

    it('does not ask again on returning to a chat left with the question open', async () => {
        await renderScreen();
        revealTrashFor('What is a lighthouse?');

        act(() => openChat('chat-2'));
        await screen.findByText('Another conversation');
        act(() => openChat('chat-1'));
        await screen.findByText('What is a lighthouse?');

        expect(revealedTrash()).toBeNull();
    });

    it('offers no delete while a turn is running', async () => {
        turn.inProgress = true;
        await renderScreen();

        expect(screen.queryByRole('button', {name: 'Delete message'})).toBeNull();
    });

    it('will not confirm once a turn has started', async () => {
        const {rerender} = await renderScreen();
        const trash = revealTrashFor('What is a lighthouse?');

        turn.inProgress = true;
        rerender(<ChatScreen/>);

        expect(trash.disabled).toBe(true);
    });
});
