import MessageFooter from './MessageFooter.jsx';

export default {
    title: 'Chat/MessageFooter',
    component: MessageFooter,
};

export const WithMetadata = {
    args: {
        message: {
            type: 'ASSISTANT',
            text: 'Here is the answer.',
            model: 'qwen3.5-9b',
            responseMetadata: {tokensPerSecond: 222.23},
        },
    },
};

export const WithoutMetadata = {
    args: {
        message: {
            type: 'ASSISTANT',
            text: 'Here is the answer.',
            model: 'qwen3.5-9b',
        },
    },
};

export const WithDelete = {
    args: {
        message: {
            type: 'ASSISTANT',
            text: 'Here is the answer.',
            responseMetadata: {tokensPerSecond: 222.23},
        },
        onDelete: () => {},
    },
};

export const DeleteOnly = {
    args: {
        message: {
            type: 'USER',
            text: 'What is a lighthouse?',
        },
        showResponseMetadata: false,
        showCopy: false,
        onDelete: () => {},
    },
};

export const DefaultModelName = {
    args: {
        message: {
            type: 'ASSISTANT',
            text: 'Here is the answer.',
        },
    },
};
