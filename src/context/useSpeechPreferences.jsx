import {useContext} from 'react';
import {SpeechPreferencesContext} from './SpeechPreferencesContext.jsx';

export const useSpeechPreferences = () => useContext(SpeechPreferencesContext);
