import SpeechBar from './SpeechBar.jsx';

const player = {
    activeKey: 'reply-1',
    paused: false,
    blocked: false,
    pause: () => {},
    resume: () => {},
    stop: () => {},
};

export default {
    title: 'Chat/SpeechBar',
    component: SpeechBar,
};

export const Playing = {
    args: {player},
};

export const Paused = {
    args: {player: {...player, paused: true}},
};
