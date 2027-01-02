import PullRequestsCard from './PullRequestsCard.jsx';

export default {
    title: 'Cards/PullRequestsCard',
    component: PullRequestsCard,
};

export const Default = {args: {content: {
    title: 'Open pull requests',
    notes: ["I couldn't read octo/lib: not found"],
    pullRequests: [
        {
            repository: 'octo/app',
            number: 12,
            title: 'Fix login when the session expires',
            author: 'ada',
            state: 'open',
            review: 'approved',
            created: '2026-12-30T10:00:00Z',
            url: 'https://github.com/octo/app/pull/12',
        },
        {
            repository: 'octo/web',
            number: 7,
            title: 'Draw cards',
            author: 'lin',
            state: 'open, draft',
            review: '',
            created: '2026-12-28T10:00:00Z',
            url: 'https://github.com/octo/web/pull/7',
        },
    ],
}}};
