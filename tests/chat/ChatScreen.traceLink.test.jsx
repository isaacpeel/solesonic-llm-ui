import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {render, screen} from '@testing-library/react';
import {useRef, useState} from 'react';

const viewer = vi.hoisted(() => ({groups: [], roles: []}));

vi.mock('../../src/providers/KeycloakProvider.jsx', () => ({
    useKeycloak: () => ({
        hasGroup: (group) => viewer.groups.includes(group),
        hasRole: (role) => viewer.roles.includes(role),
    }),
}));

vi.mock('../../src/service/ChatService.js', () => ({
    default: {deleteChatMessage: vi.fn(), findChatDetails: vi.fn(), renameChat: vi.fn()},
}));

vi.mock('../../src/service/SlashCommandService.js', () => ({default: {fetchCommands: vi.fn()}}));

vi.mock('../../src/context/useSharedData.jsx', () => ({useSharedData: vi.fn()}));

vi.mock('../../src/context/useChatTurn.jsx', () => ({
    useChatTurn: () => ({
        turnInProgress: false,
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
vi.mock('../../src/chat/composer/ChatInput.jsx', () => ({default: () => null}));
vi.mock('../../src/chat/SoundBlockedButton.jsx', () => ({default: () => null}));
vi.mock('../../src/interests/InterestOfferBanner.jsx', () => ({default: () => null}));
vi.mock('../../src/interests/NewsUpdateBanner.jsx', () => ({default: () => null}));
vi.mock('../../src/interests/InlineInterestOffer.jsx', () => ({default: () => null}));

import ChatScreen from '../../src/chat/ChatScreen.jsx';
import chatService from '../../src/service/ChatService.js';
import {useSharedData} from '../../src/context/useSharedData.jsx';

const traceId = '0f62dc07eedbceba0def93c375d32671';

function useFakeSharedData() {
    const [chatId, setChatId] = useState('chat-1');
    const [chatHistory, setChatHistory] = useState([]);
    const adoptedChatIdRef = useRef(null);
    const chatInputRef = useRef(null);

    return {chatId, setChatId, chatHistory, setChatHistory, adoptedChatIdRef, chatInputRef, setReloadHistoryTrigger: vi.fn()};
}

async function traceLinksFor({groups = [], roles = []}) {
    viewer.groups = groups;
    viewer.roles = roles;
    render(<ChatScreen/>);
    await screen.findByText('A tower with a light.');

    return screen.queryAllByRole('link', {name: 'Open trace in HyperDX'});
}

describe('the trace link on the chat screen', () => {
    beforeEach(() => {
        vi.stubEnv('VITE_HYPERDX_APP_URL', 'https://logs.example.com');
        useSharedData.mockImplementation(useFakeSharedData);
        chatService.findChatDetails.mockResolvedValue({
            chatMessages: [
                {id: 'message-1', messageType: 'USER', message: 'What is a lighthouse?'},
                {id: 'message-2', messageType: 'ASSISTANT', message: 'A tower with a light.', traceId},
                {id: 'message-3', messageType: 'SYSTEM', message: 'It failed.', progressData: {message: 'It failed.', code: 'internal', traceId}},
            ],
        });
    });

    afterEach(() => {
        vi.unstubAllEnvs();
    });

    it('is on the reply and the failed turn for a member of izzy-bot-admin', async () => {
        expect(await traceLinksFor({groups: ['izzy-bot-admin']})).toHaveLength(2);
    });

    it('is not shown to anyone else', async () => {
        expect(await traceLinksFor({})).toHaveLength(0);
    });

    it('is not shown to someone with only a feature admin role', async () => {
        expect(await traceLinksFor({roles: ['model-admin']})).toHaveLength(0);
    });
});
