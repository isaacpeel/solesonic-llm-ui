import IssuesCard from './IssuesCard.jsx';

export default {
    title: 'Cards/IssuesCard',
    component: IssuesCard,
};

export const Default = {args: {content: {
    title: 'Issues',
    jql: 'project = IB AND statusCategory != Done ORDER BY updated DESC',
    first: 1,
    total: 21,
    issues: [
        {
            key: 'IB-224',
            url: 'https://jira.example/browse/IB-224',
            summary: 'Show live progress of a deploy in the chat',
            status: 'In Progress',
            assignee: 'Ada',
            issueType: 'Story',
            priority: 'Medium',
            updated: '2026-12-30',
        },
        {
            key: 'IB-217',
            url: 'https://jira.example/browse/IB-217',
            summary: 'Deploy every agent from Woodpecker with one approval and keep the order that the services need',
            status: 'To Do',
            assignee: '',
            issueType: 'Task',
            priority: 'Medium',
            updated: '2026-12-30',
        },
    ],
}}};
