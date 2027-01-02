import LogErrorsCard from './LogErrorsCard.jsx';

export default {
    title: 'Cards/LogErrorsCard',
    component: LogErrorsCard,
};

export const Default = {args: {content: {
    title: 'Errors in llm-api',
    since: '24 hours',
    truncated: true,
    errors: [
        {
            service: 'llm-api',
            type: 'TransportException',
            message: 'A2A tool call failed while streaming the reply of the experts agent',
            count: 155,
            previous: 40,
            isNew: false,
            lastSeen: '2027-01-01T20:14:00-07:00',
            url: 'https://hyperdx.example/search?q=1',
        },
        {
            service: 'mcp-server',
            type: '',
            message: 'Rejected tool input: maxResults must be at most 50',
            count: 3,
            previous: 0,
            isNew: true,
            lastSeen: '2027-01-01T18:02:00-07:00',
            url: '',
        },
    ],
}}};
