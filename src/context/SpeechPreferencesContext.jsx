import {createContext, useCallback, useEffect, useMemo, useRef, useState} from 'react';
import PropTypes from 'prop-types';
import log from 'loglevel';
import {toast} from 'react-toastify';
import userPreferencesService from '../service/UserPreferencesService.js';

const DEFAULT_SPEED = 0.9;
const SPEED_SAVE_DELAY_MILLISECONDS = 500;

const SpeechPreferencesContext = createContext({
    autoSpeak: false,
    speed: DEFAULT_SPEED,
    setAutoSpeak: () => {},
    setSpeed: () => {},
});

export function SpeechPreferencesProvider({children}) {
    const [autoSpeak, setAutoSpeakValue] = useState(false);
    const [speed, setSpeedValue] = useState(DEFAULT_SPEED);
    const autoSpeakChangesRef = useRef(0);
    const speedChangedRef = useRef(false);
    const speedSaveTimeoutRef = useRef(null);

    useEffect(() => {
        let current = true;

        userPreferencesService.get()
            .then((preferences) => {
                if (!current) {
                    return;
                }

                if (autoSpeakChangesRef.current === 0) {
                    setAutoSpeakValue(preferences?.autoSpeak === true);
                }

                if (!speedChangedRef.current) {
                    setSpeedValue(preferences?.speechSpeed ?? DEFAULT_SPEED);
                }
            })
            .catch((caughtError) => {
                log.warn('[SpeechPreferences] Could not load preferences', caughtError);
            });

        return () => {
            current = false;
        };
    }, []);

    const setAutoSpeak = useCallback(async (enabled) => {
        autoSpeakChangesRef.current += 1;
        const change = autoSpeakChangesRef.current;

        setAutoSpeakValue(enabled);

        try {
            await userPreferencesService.patch({autoSpeak: enabled});
        } catch (caughtError) {
            log.error('[SpeechPreferences] Could not save auto-speak', caughtError);
            toast.error('Could not save your auto-speak setting. Please try again.');

            if (autoSpeakChangesRef.current === change) {
                setAutoSpeakValue(!enabled);
            }
        }
    }, []);

    const setSpeed = useCallback((nextSpeed) => {
        speedChangedRef.current = true;
        setSpeedValue(nextSpeed);
        clearTimeout(speedSaveTimeoutRef.current);

        speedSaveTimeoutRef.current = setTimeout(async () => {
            try {
                await userPreferencesService.patch({speechSpeed: nextSpeed});
            } catch (caughtError) {
                log.error('[SpeechPreferences] Could not save the speech speed', caughtError);
                toast.error('Could not save your speech speed. It applies until you reload the page.');
            }
        }, SPEED_SAVE_DELAY_MILLISECONDS);
    }, []);

    const preferences = useMemo(
        () => ({autoSpeak, speed, setAutoSpeak, setSpeed}),
        [autoSpeak, speed, setAutoSpeak, setSpeed],
    );

    return <SpeechPreferencesContext.Provider value={preferences}>{children}</SpeechPreferencesContext.Provider>;
}

SpeechPreferencesProvider.propTypes = {
    children: PropTypes.node,
};

export {SpeechPreferencesContext};
