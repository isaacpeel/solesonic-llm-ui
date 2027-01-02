import LogHealthCard from './LogHealthCard.jsx';

export default {
    title: 'Cards/LogHealthCard',
    component: LogHealthCard,
};

export const Default = {args: {content: {
    title: 'Service health',
    services: [
        {service: 'llm-api', records: 52311, errors: 155, warnings: 402, lastRecord: '2027-01-01T21:02:00-07:00'},
        {service: 'mcp-server', records: 8120, errors: 0, warnings: 12, lastRecord: '2027-01-01T21:02:00-07:00'},
        {service: 'litellm', records: 20155, errors: 3, warnings: 0, lastRecord: '2027-01-01T21:02:00-07:00'},
        {service: 'keycloak', records: 9120, errors: 0, warnings: 0, lastRecord: '2027-01-01T21:02:00-07:00'},
    ],
    restarts: [{at: '2027-01-01T20:35:00-07:00', service: 'llm-api'}],
}}};
