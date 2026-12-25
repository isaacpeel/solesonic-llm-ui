import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {act, cleanup, fireEvent, render, screen} from '@testing-library/react';

vi.mock('../../src/providers/KeycloakProvider.jsx', () => ({
    useKeycloak: () => ({hasGroup: () => false, hasRole: () => false}),
}));
vi.mock('../../src/service/AuthService.js', () => ({default: {}}));
vi.mock('../../src/service/ChatService.js', async (importOriginal) => {
    const originalModule = await importOriginal();

    return {
        ...originalModule,
        default: {
            ...originalModule.default,
            chatStream: vi.fn(),
            findChatDetails: vi.fn(),
            chatStreamResume: vi.fn(),
            cancelStream: vi.fn().mockResolvedValue(null),
            deleteChatMessage: vi.fn(),
        },
    };
});
vi.mock('../../src/service/SlashCommandService.js', () => ({default: {fetchCommands: vi.fn()}}));
vi.mock('../../src/service/SpeechService.js', () => ({default: {synthesize: vi.fn()}}));
vi.mock('../../src/service/UserPreferencesService.js', () => ({default: {get: vi.fn(), patch: vi.fn()}}));
vi.mock('../../src/util/pageLifecycle.js', () => ({
    isPageHidden: vi.fn().mockReturnValue(false),
    observePageHidden: vi.fn().mockReturnValue(() => {}),
    observePageResumed: vi.fn().mockReturnValue(() => {}),
}));
vi.mock('react-toastify', () => ({toast: Object.assign(vi.fn(), {error: vi.fn()})}));
vi.mock('../../src/hooks/useChatUrlSync.js', () => ({default: () => ({clearOpenChat: vi.fn()})}));
vi.mock('../../src/hooks/useAttachmentTray.js', () => ({
    default: () => ({trayEntries: [], commitCaptions: async () => [], clearTray: () => undefined, restoreTray: () => undefined}),
}));
vi.mock('../../src/hooks/useInterestUpdate.js', () => ({default: () => null}));
vi.mock('../../src/hooks/useInterestOffer.js', () => ({default: () => ({})}));
vi.mock('../../src/hooks/usePushPresence.js', () => ({default: () => undefined}));
vi.mock('../../src/hooks/useChatModel.js', () => ({default: () => ({labelFor: (name) => name})}));
vi.mock('../../src/hooks/useCommandAvailable.js', () => ({default: () => false}));
vi.mock('../../src/hooks/useSlashCommands.js', () => ({default: () => ({commandCandidates: []})}));
vi.mock('../../src/hooks/useSlashCommandSelection.js', () => ({default: () => ({})}));
vi.mock('../../src/hooks/useScrollToBottom.js', () => ({default: () => ({scrollContainerRef: {current: null}})}));
vi.mock('../../src/hooks/useKeyboardInset.js', () => ({default: () => 0}));
vi.mock('../../src/chat/header/ChatHeader.jsx', () => ({default: () => null}));
vi.mock('../../src/interests/InterestOfferBanner.jsx', () => ({default: () => null}));
vi.mock('../../src/interests/NewsUpdateBanner.jsx', () => ({default: () => null}));
vi.mock('../../src/interests/InlineInterestOffer.jsx', () => ({default: () => null}));

const composer = vi.hoisted(() => ({props: null}));

vi.mock('../../src/chat/composer/ChatInput.jsx', () => ({
    default: (props) => {
        composer.props = props;
        return null;
    },
}));

import chatService, {RESUME_ALREADY_COMPLETE} from '../../src/service/ChatService.js';
import speechService from '../../src/service/SpeechService.js';
import userPreferencesService from '../../src/service/UserPreferencesService.js';
import {SharedDataProvider} from '../../src/context/SharedDataContext.jsx';
import {SpeechPreferencesProvider} from '../../src/context/SpeechPreferencesContext.jsx';
import {ChatTurnProvider} from '../../src/context/ChatTurnContext.jsx';
import ChatScreen from '../../src/chat/ChatScreen.jsx';

let audio;
let turn;

class FakeAudio {
    constructor() {
        this.paused = true;
        this.play = vi.fn(() => {
            this.paused = false;
            return Promise.resolve();
        });
        this.pause = vi.fn(() => {
            this.paused = true;
        });
        audio = this;
    }
}

vi.stubGlobal('Audio', FakeAudio);

const tree = (showChat = true) => (
    <SharedDataProvider>
        <SpeechPreferencesProvider>
            <ChatTurnProvider>{showChat && <ChatScreen/>}</ChatTurnProvider>
        </SpeechPreferencesProvider>
    </SharedDataProvider>
);

const settle = () => act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
});
const frame = async (event, data, id) => {
    await act(async () => turn.onChunk({event, id, data: JSON.stringify(data)}));
    await settle();
};
const say = (delta, id = '1-1') => frame('TEXT_MESSAGE_CONTENT', {messageId: 'wire', delta}, id);
const finish = async (text) => {
    await frame('RUN_FINISHED', {result: {message: {id: 'reply-1', messageType: 'ASSISTANT', message: text}}}, '1-9');
    await act(async () => turn.finish());
    await settle();
};
const endClip = async () => {
    await act(async () => audio.onended());
    await settle();
};
const spoken = () => speechService.synthesize.mock.calls.map(([text]) => text);
const bar = () => screen.queryByRole('group', {name: 'Reading aloud'});

async function send(text) {
    act(() => composer.props.handleInputChange({target: {value: text}}));
    await act(async () => {
        void composer.props.handleSubmit();
    });
    await settle();
}

async function startReply() {
    await send('Hi');
    await frame('RUN_STARTED', {threadId: 'chat-1', runId: 'run-1', input: {messages: [{id: 'question-1', role: 'user', content: 'Hi'}]}}, '1-0');
}

async function renderChat({autoSpeak = true} = {}) {
    userPreferencesService.get.mockResolvedValue({autoSpeak, speechSpeed: 0.9});
    const rendered = render(tree());
    await settle();

    return rendered;
}

beforeEach(() => {
    vi.clearAllMocks();
    URL.createObjectURL = vi.fn(() => 'blob:clip');
    URL.revokeObjectURL = vi.fn();
    speechService.synthesize.mockResolvedValue(new Blob(['x']));
    chatService.findChatDetails.mockResolvedValue({chatMessages: []});
    chatService.chatStream.mockImplementation((payload, chatId, {onChunk, signal}) => new Promise((resolve, reject) => {
        turn = {onChunk, finish: resolve, drop: reject};
        signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), {name: 'AbortError'})));
    }));
});

afterEach(cleanup);

describe('ChatScreen speech', () => {
    it('speaks a reply while it streams, once, to its end', async () => {
        await renderChat();
        await startReply();
        expect(spoken()).toEqual([]);

        await say('One is here. Two ');
        expect(spoken()).toEqual(['One is here.']);
        expect(bar()).not.toBeNull();

        await say('is here.', '1-2');
        await finish('One is here. Two is here.');
        await endClip();
        await endClip();
        expect(spoken()).toEqual(['One is here.', 'Two is here.']);
        expect(bar()).toBeNull();
    });

    it('stays silent with auto-speak off, and reads a finished reply on demand', async () => {
        await renderChat({autoSpeak: false});
        await startReply();
        await say('One is here. ');
        await finish('One is here.');
        expect(spoken()).toEqual([]);

        fireEvent.click(screen.getByRole('button', {name: 'Read reply aloud'}));
        await settle();
        expect(spoken()).toEqual(['One is here.']);

        fireEvent.click(screen.getByRole('button', {name: 'Stop reading'}));
        expect(bar()).toBeNull();
        expect(audio.pause).toHaveBeenCalled();
    });

    it('never speaks the welcome message', async () => {
        await renderChat();
        expect(screen.getByText('Hi! How can I assist you today?')).toBeDefined();
        expect(spoken()).toEqual([]);
        expect(screen.queryByRole('button', {name: 'Read reply aloud'})).toBeNull();
    });

    it('stopping the response stops speech and leaves the rest unsaid', async () => {
        await renderChat();
        await startReply();
        await say('One is here. Two ');
        await act(async () => composer.props.onStopChat());
        expect(bar()).toBeNull();

        await finish('One is here. Two');
        expect(spoken()).toEqual(['One is here.']);
    });

    it('stops when the next message goes out, not when it is queued', async () => {
        await renderChat();
        await startReply();
        await say('One is here. Two ');
        await send('And then?');
        expect(bar()).not.toBeNull();

        const firstTurn = turn;
        await frame('RUN_FINISHED', {result: {message: {id: 'reply-1', messageType: 'ASSISTANT', message: 'One is here. Two is here.'}}}, '1-9');
        await act(async () => firstTurn.finish());
        await settle();
        expect(chatService.chatStream).toHaveBeenCalledTimes(2);
        expect(bar()).toBeNull();
    });

    it('stops when the chat screen is left, and does not start again on return', async () => {
        const {rerender} = await renderChat();
        await startReply();
        await say('One is here. Two ');
        rerender(tree(false));
        expect(audio.pause).toHaveBeenCalled();

        rerender(tree());
        await settle();
        await say('is here. Three ', '1-3');
        expect(spoken()).toEqual(['One is here.']);
    });

    it('speaks the rest once when the stream drops and history brings the reply back', async () => {
        await renderChat();
        await startReply();
        await say('One is here. Two ');

        chatService.chatStreamResume.mockResolvedValue(RESUME_ALREADY_COMPLETE);
        chatService.findChatDetails.mockResolvedValue({
            chatMessages: [
                {id: 'question-1', messageType: 'USER', message: 'Hi'},
                {id: 'reply-1', messageType: 'ASSISTANT', message: 'One is here. Two is here. Three is here.'},
            ],
        });
        await act(async () => turn.finish());
        await settle();
        await settle();
        await endClip();
        await endClip();
        await endClip();
        expect(spoken()).toEqual(['One is here.', 'Two is here.', 'Three is here.']);
        expect(bar()).toBeNull();
    });

    it('offers "Play reply" when the browser blocks it, and starts from there', async () => {
        await renderChat();
        await startReply();
        audio.play.mockImplementationOnce(() => Promise.reject(Object.assign(new Error('no'), {name: 'NotAllowedError'})));
        await say('One is here. Two ');
        expect(bar()).toBeNull();

        fireEvent.click(screen.getByRole('button', {name: 'Play reply'}));
        await settle();
        expect(bar()).not.toBeNull();
        expect(screen.queryByRole('button', {name: 'Play reply'})).toBeNull();
        expect(spoken()).toEqual(['One is here.']);
    });
});
