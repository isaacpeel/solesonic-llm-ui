import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {MemoryRouter, Route, Routes} from 'react-router';

vi.mock('../../src/hooks/useSharedSessionStream.js', () => ({default: vi.fn()}));
vi.mock('../../src/service/AuthService.js', () => ({default: {getUserId: vi.fn()}}));
vi.mock('../../src/providers/KeycloakProvider.jsx', () => ({useKeycloak: () => ({hasGroup: () => false})}));
vi.mock('../../src/hooks/useSoundPlayer.js', () => ({
    default: () => ({playSound: () => undefined, attachSoundSurface: () => undefined}),
}));
vi.mock('../../src/hooks/useScrollToBottom.js', () => ({
    default: () => ({scrollContainerRef: {current: null}, isScrolledAwayFromBottom: false, scrollToBottom: () => undefined}),
}));
vi.mock('../../src/hooks/useKeyboardInset.js', () => ({default: () => 0}));
vi.mock('../../src/service/SpeechService.js', () => ({default: {synthesize: vi.fn()}}));
vi.mock('../../src/service/SharedSessionService.js', async (importOriginal) => ({
    ...await importOriginal(),
    default: {send: vi.fn(), commands: vi.fn().mockResolvedValue([]), cancel: vi.fn(), leave: vi.fn(), answerPrompt: vi.fn()},
}));

import SharedSessionScreen from '../../src/sharedsessions/SharedSessionScreen.jsx';
import useSharedSessionStream from '../../src/hooks/useSharedSessionStream.js';
import authService from '../../src/service/AuthService.js';
import sharedSessionService from '../../src/service/SharedSessionService.js';
import speechService from '../../src/service/SpeechService.js';
import {SpeechPreferencesContext} from '../../src/context/SpeechPreferencesContext.jsx';
import {EMPTY_TRANSCRIPT, applyFrame} from '../../src/sharedsessions/sharedSessionTranscript.js';

const SESSION = {
    id: 'session-1',
    agentName: 'feud',
    status: 'ACTIVE',
    participants: [{userId: 'user-alex', seat: 0, name: 'Alex'}, {userId: 'user-sam', seat: 1, name: 'Sam'}],
    turn: {userIds: ['user-alex'], next: 'answer', over: false},
    prompt: null,
};

let audio;
let transcript;
let rerender;

vi.stubGlobal('Audio', class {
    constructor() {
        this.paused = true;
        this.play = vi.fn(() => Promise.resolve());
        this.pause = vi.fn();
        audio = this;
    }
});

const tree = () => (
    <SpeechPreferencesContext.Provider value={{autoSpeak: true, speed: 0.9, setAutoSpeak: () => {}, setSpeed: () => {}}}>
        <MemoryRouter initialEntries={['/shared-sessions/session-1']}>
            <Routes>
                <Route path="/shared-sessions/:sessionId" element={<SharedSessionScreen/>}/>
            </Routes>
        </MemoryRouter>
    </SpeechPreferencesContext.Provider>
);
const show = async () => {
    useSharedSessionStream.mockReturnValue({...transcript, loading: false, loadError: null, connected: true});
    rerender(tree());
    await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
    });
};
const frame = async (event, data) => {
    transcript = applyFrame(transcript, {event, data: JSON.stringify(data)}, 'user-alex');
    await show();
};
const startRun = () => frame('RUN_STARTED', {runId: 'run-1', input: {messages: [{id: 'm-1', name: 'Sam', content: 'Go'}]}});
const spoken = () => speechService.synthesize.mock.calls.map(([text]) => text);
const bar = () => screen.queryByRole('group', {name: 'Reading aloud'});

beforeEach(async () => {
    vi.clearAllMocks();
    URL.createObjectURL = vi.fn(() => 'blob:clip');
    URL.revokeObjectURL = vi.fn();
    speechService.synthesize.mockResolvedValue(new Blob(['x']));
    sharedSessionService.send.mockResolvedValue({runId: 'run-2'});
    sharedSessionService.cancel.mockResolvedValue(null);
    authService.getUserId.mockResolvedValue('user-alex');
    transcript = {...EMPTY_TRANSCRIPT, session: SESSION};
    useSharedSessionStream.mockReturnValue({...transcript, loading: false, loadError: null, connected: true});
    ({rerender} = render(tree()));
    await waitFor(() => expect(useSharedSessionStream).toHaveBeenLastCalledWith(expect.objectContaining({viewerUserId: 'user-alex'})));
});

afterEach(cleanup);

describe('SharedSessionScreen speech', () => {
    it('speaks a streaming reply but never what is hidden from the viewer', async () => {
        await startRun();
        await frame('TEXT_MESSAGE_CONTENT', {delta: 'Thanks Sam. [[hidden:Alex]]Sam said apple. Really.[[/hidden]] Alex, your turn. '});

        expect(spoken()[0]).toBe('Thanks Sam.');
        await frame('RUN_FINISHED', {result: {message: {messageType: 'ASSISTANT'}}});

        while (bar()) {
            await act(async () => audio.onended());
        }

        expect(spoken().join(' ')).toContain('Alex, your turn.');
        expect(spoken().join(' ')).not.toContain('apple');
    });

    it('stops and unlocks playback when the viewer sends', async () => {
        await startRun();
        await frame('TEXT_MESSAGE_CONTENT', {delta: 'One is here. Two is here.'});
        await frame('RUN_FINISHED', {result: {message: {messageType: 'ASSISTANT'}}});
        expect(bar()).not.toBeNull();

        fireEvent.change(screen.getByRole('textbox', {name: 'Your message'}), {target: {value: 'Next'}});
        fireEvent.click(screen.getByRole('button', {name: 'Send message'}));
        expect(bar()).toBeNull();
        await waitFor(() => expect(sharedSessionService.send).toHaveBeenCalled());
        expect(audio.src).toMatch(/^data:audio/);
    });

    it('stops a reply that ends in an error', async () => {
        await startRun();
        await frame('TEXT_MESSAGE_CONTENT', {delta: 'One is here. Two '});
        expect(bar()).not.toBeNull();
        await frame('RUN_ERROR', {message: 'Broken.'});
        expect(bar()).toBeNull();
        expect(spoken()).toEqual(['One is here.']);
    });
});
