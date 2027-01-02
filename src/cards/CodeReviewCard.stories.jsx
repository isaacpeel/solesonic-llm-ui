import CodeReviewCard from './CodeReviewCard.jsx';

export default {
    title: 'Cards/CodeReviewCard',
    component: CodeReviewCard,
};

export const Default = {args: {content: {
    repository: 'octo/app',
    number: 12,
    title: 'Fix login when the session expires',
    url: 'https://github.com/octo/app/pull/12',
    commit: '0123456',
    summary: 'Renews the session in `login()` before it expires.',
    findings: [
        {
            file: 'src/auth/session.py',
            problem: '`renew()` is called without a lock, so two requests can renew at once.',
            why: 'The second renewal invalidates the first token, and the user is signed out.',
        },
    ],
    notes: ['Only the diff was read, not the rest of the code.'],
}}};
