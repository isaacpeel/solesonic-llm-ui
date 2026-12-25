import {useEffect, useMemo, useState} from 'react';
import log from 'loglevel';
import {toast} from 'react-toastify';
import speechService from '../service/SpeechService.js';
import {silentClipDataUri} from '../util/silentClip.js';
import {endsWithSentence, normalizeLines, speechSegments} from '../util/speechText.js';

const FIRST_SENTENCE_MARK = 'speech-first-sentence';
const FIRST_AUDIO_MARK = 'speech-first-audio';

/* A tool call or a form can hold a stream for long; the sentence before it should not wait for the next word. */
const STALLED_STREAM_DELAY_MILLISECONDS = 400;

const WAITING = 'waiting';
const ACTIVE = 'active';
const FINISHED = 'finished';
const DISMISSED = 'dismissed';

const IDLE_PLAYBACK = {activeKey: null, paused: false, blocked: false};

/* Safari only keeps allowing playback on the element first started inside a user gesture. */
let sharedAudioElement = null;
let speechPlayerUnlocked = false;
let speechInProgress = false;

function getSharedAudioElement() {
    if (!sharedAudioElement && typeof Audio !== 'undefined') {
        sharedAudioElement = new Audio();
    }

    return sharedAudioElement;
}

function detachAudioHandlers(audioElement) {
    audioElement.onended = null;
    audioElement.onerror = null;
    audioElement.onplaying = null;
    audioElement.onpause = null;
}

/* Must run synchronously inside the click or key press, like unlockSoundPlayer. */
export function unlockSpeechPlayer() {
    const audioElement = getSharedAudioElement();

    if (!audioElement || speechPlayerUnlocked || speechInProgress) {
        return;
    }

    speechPlayerUnlocked = true;
    detachAudioHandlers(audioElement);
    audioElement.src = silentClipDataUri();

    audioElement.play()?.catch?.((playError) => {
        if (playError?.name !== 'AbortError') {
            speechPlayerUnlocked = false;
        }
    });
}

/*
 * Normally the count of what is queued. The final text can also be only the end of what was
 * streamed; then it goes on after the last sentence they share.
 */
function firstUnqueuedPosition(queued, segments) {
    if (segments.every((segment, position) => position >= queued.length || segment === queued[position])) {
        return queued.length;
    }

    const sharedPosition = segments.lastIndexOf(queued.at(-1));

    return sharedPosition < 0 ? queued.length : sharedPosition + 1;
}

/*
 * Speaks one reply at a time, one clip per sentence. Each reply keeps a record of the sentences
 * already queued, so a reply that is fed again, resumed or renamed never repeats one.
 */
function createSpeechPlayer(onPlaybackChange) {
    const replies = new Map();
    let activeReply = null;
    let speed = 1;

    const publish = () => {
        speechInProgress = !!activeReply;
        onPlaybackChange(activeReply
            ? {activeKey: activeReply.key, paused: activeReply.paused, blocked: activeReply.blocked}
            : IDLE_PLAYBACK);
    };

    const applySpeed = () => {
        if (!sharedAudioElement) {
            return;
        }

        /* Loading a clip resets the rate to the default one, so both are set. */
        sharedAudioElement.defaultPlaybackRate = speed;
        sharedAudioElement.playbackRate = speed;
        sharedAudioElement.preservesPitch = true;
    };

    const createReply = (key) => {
        const reply = {
            key,
            text: null,
            spokenPrefix: '',
            prefixSegments: [],
            stallTimeoutId: null,
            sentenceCompletedAt: null,
            isFinal: false,
            segments: [],
            position: 0,
            clips: new Map(),
            state: WAITING,
            startingPosition: null,
            clipLoaded: false,
            paused: false,
            blocked: false,
            measuring: false,
        };

        replies.set(key, reply);

        return reply;
    };

    const queueText = (reply, text, isFinal) => {
        reply.text = text;
        reply.isFinal = isFinal;

        const normalizedText = normalizeLines(text);

        /* A replayed stream starts again from nothing; it has caught up once it passes what was read. */
        if (!isFinal && normalizedText.length < reply.spokenPrefix.length && reply.spokenPrefix.startsWith(normalizedText)) {
            return;
        }

        const segments = normalizedText.startsWith(reply.spokenPrefix)
            ? [...reply.prefixSegments, ...speechSegments(normalizedText.slice(reply.spokenPrefix.length), {isFinal})]
            : speechSegments(normalizedText, {isFinal});

        reply.segments.push(...segments.slice(firstUnqueuedPosition(reply.segments, segments)));
    };

    const releaseStalledSentence = (reply) => {
        const normalizedText = normalizeLines(reply.text);

        if (!normalizedText.startsWith(reply.spokenPrefix) || !endsWithSentence(normalizedText.slice(reply.spokenPrefix.length))) {
            return;
        }

        reply.prefixSegments = [
            ...reply.prefixSegments,
            ...speechSegments(normalizedText.slice(reply.spokenPrefix.length), {isFinal: true}),
        ];
        reply.spokenPrefix = normalizedText;
        reply.segments.push(...reply.prefixSegments.slice(reply.segments.length));
    };

    const fetchClip = (reply, position) => {
        if (position >= reply.segments.length || reply.clips.has(position)) {
            return reply.clips.get(position);
        }

        const controller = new AbortController();
        const clip = {controller, objectUrl: null};

        clip.ready = speechService.synthesize(reply.segments[position], {signal: controller.signal}).then((blob) => {
            if (!controller.signal.aborted) {
                clip.objectUrl = URL.createObjectURL(blob);
            }
        });
        /* A clip fetched ahead may fail before anything waits for it; it is reported once its turn comes. */
        clip.ready.catch(() => {});
        reply.clips.set(position, clip);

        return clip;
    };

    const releaseClip = (reply, position) => {
        const clip = reply.clips.get(position);

        clip?.controller.abort();

        if (clip?.objectUrl) {
            URL.revokeObjectURL(clip.objectUrl);
        }

        reply.clips.delete(position);
    };

    const endReply = (reply, state) => {
        reply.state = state;
        clearTimeout(reply.stallTimeoutId);

        if (activeReply !== reply) {
            return;
        }

        [...reply.clips.keys()].forEach((position) => releaseClip(reply, position));
        Object.assign(reply, {startingPosition: null, clipLoaded: false, paused: false, blocked: false});
        activeReply = null;

        if (sharedAudioElement) {
            detachAudioHandlers(sharedAudioElement);
            sharedAudioElement.pause();
        }
    };

    const failReply = (reply, caughtError) => {
        log.warn('[useSpeechPlayer] Could not speak a reply', caughtError);
        toast.error('This reply could not be read aloud.');
        endReply(reply, DISMISSED);
        activateNextReply();
        publish();
    };

    const startLoadedClip = async (reply) => {
        try {
            await sharedAudioElement.play();

            if (activeReply === reply && reply.blocked) {
                reply.blocked = false;
                publish();
            }
        } catch (playError) {
            if (activeReply !== reply || playError?.name === 'AbortError') {
                return;
            }

            if (playError?.name === 'NotAllowedError') {
                reply.blocked = true;
                reply.measuring = false;
                publish();
                return;
            }

            failReply(reply, playError);
        }
    };

    const handleClipEnded = (reply) => {
        releaseClip(reply, reply.position);
        reply.position += 1;
        reply.startingPosition = null;
        reply.clipLoaded = false;
        void continueReply(reply);
    };

    const handlePlaying = (reply) => {
        if (reply.measuring) {
            reply.measuring = false;
            performance.mark(FIRST_AUDIO_MARK);
            performance.measure(FIRST_AUDIO_MARK, FIRST_SENTENCE_MARK, FIRST_AUDIO_MARK);
        }

        if (reply.paused && !sharedAudioElement.paused) {
            reply.paused = false;
            publish();
        }
    };

    /* A headset button, a phone call or the system can pause the element too. */
    const handlePausedOutside = (reply) => {
        if (!reply.paused && sharedAudioElement.paused && !sharedAudioElement.ended) {
            reply.paused = true;
            publish();
        }
    };

    const continueReply = async (reply) => {
        const {position} = reply;

        if (position >= reply.segments.length) {
            if (reply.isFinal) {
                endReply(reply, FINISHED);
                activateNextReply();
                publish();
            }

            return;
        }

        const clip = fetchClip(reply, position);
        fetchClip(reply, position + 1);

        if (reply.startingPosition === position) {
            return;
        }

        reply.startingPosition = position;

        try {
            await clip.ready;
        } catch (caughtError) {
            if (activeReply === reply && !clip.controller.signal.aborted) {
                failReply(reply, caughtError);
            }

            return;
        }

        const audioElement = getSharedAudioElement();

        if (activeReply !== reply || clip.controller.signal.aborted || !audioElement) {
            return;
        }

        audioElement.onended = () => handleClipEnded(reply);
        audioElement.onerror = () => failReply(reply, audioElement.error);
        audioElement.onplaying = () => handlePlaying(reply);
        audioElement.onpause = () => handlePausedOutside(reply);
        audioElement.src = clip.objectUrl;
        applySpeed();
        reply.clipLoaded = true;

        if (!reply.paused) {
            void startLoadedClip(reply);
        }
    };

    const activateReply = (reply) => {
        reply.state = ACTIVE;
        activeReply = reply;
        void continueReply(reply);
    };

    const activateNextReply = () => {
        const nextReply = [...replies.values()]
            .find((reply) => reply.state === WAITING && reply.position < reply.segments.length);

        if (nextReply) {
            activateReply(nextReply);
        }
    };

    const speakQueued = (reply, hadSegments) => {
        if (reply === activeReply) {
            void continueReply(reply);
            return;
        }

        if (reply.position >= reply.segments.length) {
            return;
        }

        reply.state = WAITING;

        if (!activeReply) {
            if (!hadSegments) {
                performance.mark(FIRST_SENTENCE_MARK, {startTime: reply.sentenceCompletedAt ?? performance.now()});
                reply.measuring = true;
            }

            activateReply(reply);
            publish();
        }
    };

    const dismissAll = () => {
        [...replies.values()]
            .filter((reply) => reply.state === WAITING || reply.state === ACTIVE)
            .forEach((reply) => endReply(reply, DISMISSED));
    };

    const stop = () => {
        const wasActive = !!activeReply;

        dismissAll();

        if (wasActive) {
            publish();
        }
    };

    const speak = (key, text) => {
        dismissAll();

        const reply = createReply(key);
        queueText(reply, text, true);

        if (reply.segments.length > 0) {
            activateReply(reply);
        }

        publish();
    };

    return {
        speak,

        /* For a click on a reply's own button. */
        toggle: (key, text) => {
            const wasSpeaking = activeReply?.key === key;

            stop();

            if (!wasSpeaking) {
                unlockSpeechPlayer();
                speak(key, text);
            }
        },

        feed: (key, text, isFinal) => {
            const reply = replies.get(key) ?? createReply(key);

            if (reply.state === DISMISSED || (reply.text === text && reply.isFinal === isFinal)) {
                return;
            }

            const hadSegments = reply.segments.length > 0;

            clearTimeout(reply.stallTimeoutId);
            queueText(reply, text, isFinal);

            if (!hadSegments && endsWithSentence(text)) {
                reply.sentenceCompletedAt = performance.now();
            }

            speakQueued(reply, hadSegments);

            if (!isFinal) {
                reply.stallTimeoutId = setTimeout(() => {
                    const hadSegmentsBefore = reply.segments.length > 0;
                    releaseStalledSentence(reply);
                    speakQueued(reply, hadSegmentsBefore);
                }, STALLED_STREAM_DELAY_MILLISECONDS);
            }
        },

        rekey: (key, nextKey) => {
            const reply = replies.get(key);

            if (!reply) {
                return;
            }

            replies.delete(key);
            reply.key = nextKey;
            replies.set(nextKey, reply);

            if (reply === activeReply) {
                publish();
            }
        },

        drop: (key) => {
            const reply = replies.get(key);

            if (!reply || reply.state === DISMISSED) {
                return;
            }

            const wasActive = reply === activeReply;
            endReply(reply, DISMISSED);

            if (wasActive) {
                activateNextReply();
                publish();
            }
        },

        pause: () => {
            if (activeReply && !activeReply.paused) {
                activeReply.paused = true;
                sharedAudioElement?.pause();
                publish();
            }
        },

        /* Also the way out of a blocked play, when called from a click. */
        resume: () => {
            if (!activeReply) {
                return;
            }

            activeReply.paused = false;
            activeReply.blocked = false;

            if (activeReply.clipLoaded) {
                void startLoadedClip(activeReply);
            }

            publish();
        },

        dismissBlocked: () => {
            if (activeReply?.blocked) {
                stop();
            }
        },

        stop,

        setSpeed: (nextSpeed) => {
            speed = nextSpeed;
            applySpeed();
        },
    };
}

function useSpeechPlayer({speed}) {
    const [playback, setPlayback] = useState(IDLE_PLAYBACK);
    const [player] = useState(() => createSpeechPlayer(setPlayback));

    useEffect(() => {
        player.setSpeed(speed);
    }, [player, speed]);

    useEffect(() => () => player.stop(), [player]);

    return useMemo(() => ({...playback, ...player, unlock: unlockSpeechPlayer}), [playback, player]);
}

export default useSpeechPlayer;
