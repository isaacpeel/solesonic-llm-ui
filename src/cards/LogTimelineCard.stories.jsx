import LogTimelineCard from './LogTimelineCard.jsx';

export default {
    title: 'Cards/LogTimelineCard',
    component: LogTimelineCard,
};

export const Default = {args: {content: {
    title: 'Errors and warnings over time',
    bucket: 'hour',
    services: ['llm-api', 'mcp-server'],
    points: [
        {at: '2027-01-01T00:00:00-07:00', records: 1000, errors: 0, warnings: 70},
        {at: '2027-01-01T01:00:00-07:00', records: 1000, errors: 33, warnings: 18},
        {at: '2027-01-01T02:00:00-07:00', records: 1000, errors: 36, warnings: 59},
        {at: '2027-01-01T03:00:00-07:00', records: 1000, errors: 5, warnings: 50},
        {at: '2027-01-01T04:00:00-07:00', records: 1000, errors: 30, warnings: 32},
        {at: '2027-01-01T05:00:00-07:00', records: 1000, errors: 38, warnings: 68},
        {at: '2027-01-01T06:00:00-07:00', records: 1000, errors: 11, warnings: 3},
        {at: '2027-01-01T07:00:00-07:00', records: 1000, errors: 26, warnings: 66},
        {at: '2027-01-01T08:00:00-07:00', records: 1000, errors: 39, warnings: 39},
        {at: '2027-01-01T09:00:00-07:00', records: 1000, errors: 16, warnings: 45},
        {at: '2027-01-01T10:00:00-07:00', records: 1000, errors: 21, warnings: 63},
        {at: '2027-01-01T11:00:00-07:00', records: 1000, errors: 39, warnings: 11},
        {at: '2027-01-01T12:00:00-07:00', records: 1000, errors: 21, warnings: 69},
        {at: '2027-01-01T13:00:00-07:00', records: 1000, errors: 16, warnings: 25},
        {at: '2027-01-01T14:00:00-07:00', records: 1000, errors: 39, warnings: 55},
        {at: '2027-01-01T15:00:00-07:00', records: 1000, errors: 26, warnings: 55},
        {at: '2027-01-01T16:00:00-07:00', records: 1000, errors: 11, warnings: 25},
        {at: '2027-01-01T17:00:00-07:00', records: 1000, errors: 38, warnings: 69},
        {at: '2027-01-01T18:00:00-07:00', records: 1000, errors: 30, warnings: 11},
        {at: '2027-01-01T19:00:00-07:00', records: 1000, errors: 5, warnings: 63},
        {at: '2027-01-01T20:00:00-07:00', records: 1000, errors: 126, warnings: 45},
        {at: '2027-01-01T21:00:00-07:00', records: 1000, errors: 33, warnings: 39},
        {at: '2027-01-01T22:00:00-07:00', records: 1000, errors: 0, warnings: 66},
        {at: '2027-01-01T23:00:00-07:00', records: 1000, errors: 33, warnings: 3},
    ],
}}};
