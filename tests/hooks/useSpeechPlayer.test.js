import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';

vi.mock('../../src/service/SpeechService.js', () => ({default: {synthesize: vi.fn()}}));
vi.mock('react-toastify', () => ({toast: Object.assign(vi.fn(), {error: vi.fn()})}));

let act;
let renderHook;
let cleanup;
let useSpeechPlayer;
let unlockSpeechPlayer;
let speechService;
let toast;
let audio;
let requests;

const THREE_SENTENCES = 'One is here. Two is here. Three is here.';

function namedError(name) {
    return Object.assign(new Error(name), {name});
}

class FakeAudio {
    constructor() {
        this.src = '';
        this.paused = true;
        this.ended = false;
        this.playbackRate = 1;
        this.defaultPlaybackRate = 1;
        this.preservesPitch = false;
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

const settle = () => act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
});
const spokenTexts = () => requests.map((request) => request.text);
const endClip = async () => {
    await act(async () => audio.onended());
    await settle();
};

async function renderPlayer(speed = 0.9) {
    const rendered = renderHook((props) => useSpeechPlayer(props), {initialProps: {speed}});
    const run = async (action) => {
        act(() => action(rendered.result.current));
        await settle();
    };

    return {...rendered, run, player: () => rendered.result.current};
}

beforeEach(async () => {
    vi.resetModules();
    audio = null;
    requests = [];
    vi.stubGlobal('Audio', FakeAudio);

    let clipCount = 0;
    URL.createObjectURL = vi.fn(() => `blob:clip-${clipCount += 1}`);
    URL.revokeObjectURL = vi.fn();

    ({act, renderHook, cleanup} = await import('@testing-library/react'));
    ({default: useSpeechPlayer, unlockSpeechPlayer} = await import('../../src/hooks/useSpeechPlayer.js'));
    ({default: speechService} = await import('../../src/service/SpeechService.js'));
    ({toast} = await import('react-toastify'));
    toast.error.mockClear();
    speechService.synthesize.mockReset();
    speechService.synthesize.mockImplementation((text, {signal}) => {
        requests.push({text, signal});
        return Promise.resolve(new Blob([text]));
    });
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

describe('useSpeechPlayer', () => {
    it('plays the sentences in order, fetching one ahead', async () => {
        const {run, player} = await renderPlayer();

        await run((current) => current.speak('reply', THREE_SENTENCES));
        expect(player().activeKey).toBe('reply');
        expect(spokenTexts()).toEqual(['One is here.', 'Two is here.']);
        expect(audio.src).toBe('blob:clip-1');

        await endClip();
        expect(spokenTexts()).toEqual(['One is here.', 'Two is here.', 'Three is here.']);
        expect(audio.src).toBe('blob:clip-2');
        expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:clip-1');

        await endClip();
        await endClip();
        expect(player().activeKey).toBeNull();
        expect(URL.revokeObjectURL).toHaveBeenCalledTimes(3);
    });

    it('plays at the given speed, changes the clip being played and keeps the speed for the next one', async () => {
        const {run, rerender} = await renderPlayer(0.9);

        await run((current) => current.speak('reply', THREE_SENTENCES));
        expect(audio.playbackRate).toBe(0.9);
        expect(audio.preservesPitch).toBe(true);

        rerender({speed: 1.25});
        expect(audio.playbackRate).toBe(1.25);
        expect(audio.play).toHaveBeenCalledOnce();

        audio.playbackRate = 1;
        await endClip();
        expect(audio.playbackRate).toBe(1.25);
        expect(audio.defaultPlaybackRate).toBe(1.25);
    });

    it('speaks each sentence of a streaming reply once and ends when the reply is final', async () => {
        const {run, player} = await renderPlayer();

        await run((current) => current.feed('reply', 'One is here. Two ', false));
        await run((current) => current.feed('reply', 'One is here. Two is ', false));
        expect(spokenTexts()).toEqual(['One is here.']);

        await endClip();
        expect(player().activeKey).toBe('reply');

        await run((current) => current.feed('reply', 'One is here. Two is here.', true));
        expect(spokenTexts()).toEqual(['One is here.', 'Two is here.']);

        await endClip();
        expect(player().activeKey).toBeNull();

        await run((current) => current.feed('reply', 'One is here. Two is here.', true));
        expect(requests).toHaveLength(2);
    });

    it('pauses and resumes', async () => {
        const {run, player} = await renderPlayer();

        await run((current) => current.speak('reply', THREE_SENTENCES));
        await run((current) => current.pause());
        expect(player().paused).toBe(true);
        expect(audio.pause).toHaveBeenCalled();

        await run((current) => current.resume());
        expect(player().paused).toBe(false);
        expect(audio.play).toHaveBeenCalledTimes(2);
        expect(audio.src).toBe('blob:clip-1');
    });

    it('does not start a clip that arrives while paused', async () => {
        const {run} = await renderPlayer();
        let deliver;
        speechService.synthesize.mockImplementationOnce(() => new Promise((resolve) => {
            deliver = resolve;
        }));

        await run((current) => current.speak('reply', 'Only one.'));
        await run((current) => current.pause());
        await run(() => deliver(new Blob(['x'])));
        expect(audio.play).not.toHaveBeenCalled();

        await run((current) => current.resume());
        expect(audio.play).toHaveBeenCalledOnce();
    });

    it('shows a pause made outside the page', async () => {
        const {run, player} = await renderPlayer();

        await run((current) => current.speak('reply', THREE_SENTENCES));
        audio.paused = true;
        act(() => audio.onpause());
        expect(player().paused).toBe(true);
    });

    it('stop aborts what is being fetched and never speaks that reply again', async () => {
        const {run, player} = await renderPlayer();

        await run((current) => current.feed('reply', THREE_SENTENCES, false));
        await run((current) => current.stop());
        expect(player().activeKey).toBeNull();
        expect(requests.every((request) => request.signal.aborted)).toBe(true);
        expect(audio.pause).toHaveBeenCalled();

        await run((current) => current.feed('reply', `${THREE_SENTENCES} Four is here.`, true));
        expect(requests).toHaveLength(2);
    });

    it('stop also silences a reply that has no finished sentence yet', async () => {
        const {run} = await renderPlayer();

        await run((current) => current.feed('reply', 'One is', false));
        await run((current) => current.stop());
        await run((current) => current.feed('reply', 'One is here.', true));
        expect(requests).toEqual([]);
    });

    it('stops when it unmounts', async () => {
        const {run, unmount} = await renderPlayer();

        await run((current) => current.speak('reply', THREE_SENTENCES));
        unmount();
        expect(audio.pause).toHaveBeenCalled();
        expect(audio.onended).toBeNull();
    });

    it('starting another reply replaces the one being spoken', async () => {
        const {run, player} = await renderPlayer();

        await run((current) => current.feed('live', THREE_SENTENCES, false));
        await run((current) => current.speak('old', 'Old one.'));
        expect(player().activeKey).toBe('old');
        expect(requests[0].signal.aborted).toBe(true);

        await run((current) => current.feed('live', `${THREE_SENTENCES} Four is here.`, true));
        await endClip();
        expect(player().activeKey).toBeNull();
    });

    it('toggles a reply, unlocking playback inside the click', async () => {
        const {run, player} = await renderPlayer();

        act(() => player().toggle('reply', THREE_SENTENCES));
        expect(audio.play).toHaveBeenCalledOnce();
        expect(audio.src).toMatch(/^data:audio/);
        await settle();
        expect(audio.src).toBe('blob:clip-1');

        await run((current) => current.toggle('reply', THREE_SENTENCES));
        expect(player().activeKey).toBeNull();
    });

    it('a second streaming reply waits for the first, and stop silences both', async () => {
        const {run, player} = await renderPlayer();

        await run((current) => current.feed('first', 'First one.', true));
        await run((current) => current.feed('second', 'Second one.', true));
        expect(spokenTexts()).toEqual(['First one.']);

        await endClip();
        expect(player().activeKey).toBe('second');
        expect(spokenTexts()).toEqual(['First one.', 'Second one.']);

        await run((current) => current.feed('third', 'Third one.', true));
        await run((current) => current.stop());
        expect(player().activeKey).toBeNull();
        expect(requests).toHaveLength(2);
    });

    it('drops a reply that is gone and goes on with the next', async () => {
        const {run, player} = await renderPlayer();

        await run((current) => current.feed('first', THREE_SENTENCES, true));
        await run((current) => current.feed('second', 'Second one.', true));
        await run((current) => current.drop('first'));
        expect(player().activeKey).toBe('second');
    });

    it('keeps its place when a reply gets a new key', async () => {
        const {run, player} = await renderPlayer();

        await run((current) => current.feed('local', 'One is here. Two ', false));
        await run((current) => current.rekey('local', 'server'));
        expect(player().activeKey).toBe('server');

        await run((current) => current.feed('server', THREE_SENTENCES, true));
        await endClip();
        await endClip();
        expect(spokenTexts()).toEqual(['One is here.', 'Two is here.', 'Three is here.']);
    });

    it('holds the queue while the browser blocks playback, then starts from there', async () => {
        const {run, player} = await renderPlayer();
        unlockSpeechPlayer();
        audio.play.mockImplementationOnce(() => Promise.reject(namedError('NotAllowedError')));

        await run((current) => current.feed('reply', THREE_SENTENCES, true));
        expect(player().blocked).toBe(true);
        expect(toast.error).not.toHaveBeenCalled();

        await run((current) => current.resume());
        expect(player().blocked).toBe(false);
        expect(player().activeKey).toBe('reply');
        expect(audio.src).toBe('blob:clip-1');
    });

    it('dismisses a blocked reply but leaves a playing one alone', async () => {
        const {run, player} = await renderPlayer();

        await run((current) => current.speak('reply', THREE_SENTENCES));
        await run((current) => current.dismissBlocked());
        expect(player().activeKey).toBe('reply');

        audio.play.mockImplementationOnce(() => Promise.reject(namedError('NotAllowedError')));
        await endClip();
        await run((current) => current.dismissBlocked());
        expect(player().activeKey).toBeNull();
    });

    it('ends the reply with one message when a clip fails', async () => {
        const {run, player} = await renderPlayer();
        speechService.synthesize.mockImplementation(() => Promise.reject(new Error('503')));

        await run((current) => current.feed('reply', THREE_SENTENCES, false));
        expect(player().activeKey).toBeNull();
        expect(toast.error).toHaveBeenCalledOnce();

        await run((current) => current.feed('reply', `${THREE_SENTENCES} Four is here.`, true));
        expect(toast.error).toHaveBeenCalledOnce();
    });

    it('ends the reply with one message when a clip cannot be decoded', async () => {
        const {run, player} = await renderPlayer();

        await run((current) => current.speak('reply', THREE_SENTENCES));
        await run(() => audio.onerror());
        expect(player().activeKey).toBeNull();
        expect(toast.error).toHaveBeenCalledOnce();
    });

    it('is silent about an interrupted play', async () => {
        const {run, player} = await renderPlayer();
        unlockSpeechPlayer();
        audio.play.mockImplementationOnce(() => Promise.reject(namedError('AbortError')));

        await run((current) => current.speak('reply', THREE_SENTENCES));
        expect(player().activeKey).toBe('reply');
        expect(toast.error).not.toHaveBeenCalled();
    });

    it('unlocks once, and never over a reply being spoken', async () => {
        const {run} = await renderPlayer();

        unlockSpeechPlayer();
        unlockSpeechPlayer();
        expect(audio.play).toHaveBeenCalledOnce();
        expect(audio.src).toMatch(/^data:audio\/wav/);

        await run((current) => current.speak('reply', THREE_SENTENCES));
        unlockSpeechPlayer();
        expect(audio.src).toBe('blob:clip-1');
    });

    const waitOutStall = () => act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 450));
    });

    it('speaks a finished sentence when the stream stalls, and the rest once', async () => {
        const {run} = await renderPlayer();

        await run((current) => current.feed('reply', 'Let me look.', false));
        expect(requests).toEqual([]);
        await waitOutStall();
        expect(spokenTexts()).toEqual(['Let me look.']);

        await run((current) => current.feed('reply', 'Let me look.Here it is. Done', false));
        await run((current) => current.feed('reply', 'Let me look.Here it is. Done now.', true));
        await endClip();
        await endClip();
        expect(spokenTexts()).toEqual(['Let me look.', 'Here it is.', 'Done now.']);
    });

    it('does not speak half a sentence when the stream stalls, or anything once stopped', async () => {
        const {run} = await renderPlayer();

        await run((current) => current.feed('reply', 'Let me', false));
        await waitOutStall();
        await run((current) => current.feed('reply', 'Let me look.', false));
        await run((current) => current.stop());
        await waitOutStall();
        expect(requests).toEqual([]);
    });

    it('does not repeat a stalled sentence when the stream is replayed from its start', async () => {
        const {run} = await renderPlayer();

        await run((current) => current.feed('reply', 'One. Two is here.', false));
        await waitOutStall();
        await run((current) => current.feed('reply', 'One', false));
        await run((current) => current.feed('reply', 'One. Two is here.Three is here.', true));
        await endClip();
        await endClip();
        expect(spokenTexts()).toEqual(['One.', 'Two is here.', 'Three is here.']);
    });

    it('speaks the end of a reply whose final text is only its last part', async () => {
        const {run} = await renderPlayer();

        await run((current) => current.feed('reply', 'Before one. Before two. After one. After two', false));
        await run((current) => current.feed('reply', 'After one. After two.', true));
        await endClip();
        await endClip();
        await endClip();
        expect(spokenTexts()).toEqual(['Before one.', 'Before two.', 'After one.', 'After two.']);
    });

    it('measures the time from the first sentence to the first sound', async () => {
        const measure = vi.spyOn(performance, 'measure');
        const {run} = await renderPlayer();

        await run((current) => current.feed('reply', 'One is here. Two ', false));
        act(() => audio.onplaying());
        act(() => audio.onplaying());
        expect(measure).toHaveBeenCalledOnce();
        expect(measure.mock.calls[0][0]).toBe('speech-first-audio');
        measure.mockRestore();
    });
});
