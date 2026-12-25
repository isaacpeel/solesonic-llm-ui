import MessageSpeakButton from './MessageSpeakButton.jsx';

export default {
    title: 'Chat/MessageSpeakButton',
    component: MessageSpeakButton,
    argTypes: {
        onToggle: {action: 'toggled'},
    },
};

export const Default = {};

export const Speaking = {
    args: {speaking: true},
};
