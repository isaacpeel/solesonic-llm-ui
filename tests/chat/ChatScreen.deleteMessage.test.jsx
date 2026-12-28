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

function openDialogFor(text) {
    const container = screen.getByText(text).closest('.chat-message-container');
    fireEvent.click(within(container).getByRole('button', {name: 'Delete message'}));

    return screen.getByRole('dialog');
}

function confirmDeleting(text) {
    fireEvent.click(within(openDialogFor(text)).getByRole('button', {name: 'Delete'}));
}

describe('deleting a message from the chat screen', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        turn.inProgress = false;
        useSharedData.mockImplementation(useFakeSharedData);
        chatService.findChatDetails.mockImplementation(async (chatId) => ({chatMessages: chats[chatId]}));
    });

    it('asks first, opens on Cancel, and deletes nothing when cancelled', async () => {
        await renderScreen();
        const dialog = openDialogFor('What is a lighthouse?');
        const cancel = within(dialog).getByRole('button', {name: 'Cancel'});

        expect(document.activeElement).toBe(cancel);
        fireEvent.click(cancel);

        expect(screen.queryByRole('dialog')).toBeNull();
        expect(chatService.deleteChatMessage).not.toHaveBeenCalled();
        expect(screen.getByText('What is a lighthouse?')).toBeTruthy();
    });

    it('removes only that message and says so on a 204', async () => {
        chatService.deleteChatMessage.mockResolvedValue(null);
        await renderScreen();

        confirmDeleting('What is a lighthouse?');

        await waitFor(() => expect(screen.queryByText('What is a lighthouse?')).toBeNull());
        expect(chatService.deleteChatMessage).toHaveBeenCalledWith('chat-1', 'message-1');
        expect(screen.getByText('A tower with a light.')).toBeTruthy();
        expect(screen.queryByRole('dialog')).toBeNull();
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
        expect(screen.queryByRole('dialog')).toBeNull();
        expect(toast.success).not.toHaveBeenCalled();
    });

    it('sends one request however often Delete is pressed', async () => {
        chatService.deleteChatMessage.mockReturnValue(new Promise(() => {}));
        await renderScreen();

        const dialog = openDialogFor('What is a lighthouse?');
        fireEvent.click(within(dialog).getByRole('button', {name: 'Delete'}));
        fireEvent.click(within(dialog).getByRole('button', {name: 'Deleting…'}));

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
        expect(screen.queryByRole('dialog')).toBeNull();
        const dialog = openDialogFor('Another conversation');

        await act(async () => finishDelete(null));

        expect(within(dialog).getByRole('button', {name: 'Delete'}).disabled).toBe(false);
        expect(screen.getByRole('dialog')).toBe(dialog);
        expect(screen.getAllByText('Another conversation').length).toBeGreaterThan(0);
    });

    it('does not ask again on returning to a chat left with the question open', async () => {
        await renderScreen();
        openDialogFor('What is a lighthouse?');

        act(() => openChat('chat-2'));
        await screen.findByText('Another conversation');
        act(() => openChat('chat-1'));
        await screen.findByText('What is a lighthouse?');

        expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('offers no delete while a turn is running', async () => {
        turn.inProgress = true;
        await renderScreen();

        expect(screen.queryByRole('button', {name: 'Delete message'})).toBeNull();
    });

    it('will not confirm once a turn has started', async () => {
        const {rerender} = await renderScreen();
        const dialog = openDialogFor('What is a lighthouse?');

        turn.inProgress = true;
        rerender(<ChatScreen/>);

        expect(within(dialog).getByRole('button', {name: 'Delete'}).disabled).toBe(true);
    });
});
