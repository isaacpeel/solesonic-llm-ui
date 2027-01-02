import JobsCard from './JobsCard.jsx';

export default {
    title: 'Cards/JobsCard',
    component: JobsCard,
};

export const Default = {args: {content: {
    title: '2 new jobs for you · Jan 02',
    question: 'Equity: must-have, nice to have, avoid, or don’t care?',
    jobs: [
        {
            number: 1,
            title: 'Data Engineer',
            url: 'https://acme.example/careers/1',
            company: 'Acme',
            size: 'startup (est.)',
            location: 'Denver, CO',
            mode: 'Hybrid',
            salary: '$150k-$180k a year',
            why: ['uses dbt', 'small team'],
            updated: false,
        },
        {
            number: 2,
            title: 'Platform Engineer',
            url: 'https://big.example/jobs/9',
            company: 'Big Co',
            size: '',
            location: '',
            mode: 'Remote',
            salary: 'not listed',
            why: [],
            updated: true,
        },
    ],
}, onReply: () => {}}};
