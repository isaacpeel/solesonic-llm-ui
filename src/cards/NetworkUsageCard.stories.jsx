import NetworkUsageCard from './NetworkUsageCard.jsx';

export default {
    title: 'Cards/NetworkUsageCard',
    component: NetworkUsageCard,
};

export const TopDevices = {args: {content: {
    title: 'Top devices',
    kind: 'devices',
    from: '2027-01-01T00:00:00-07:00',
    to: '2027-01-01T21:02:07-07:00',
    truncated: true,
    rows: [
        {name: 'front-door', detail: '02:00:00:00:00:01', bytes: 87853409923.0, flows: null},
        {name: 'office tv', detail: '02:00:00:00:00:02', bytes: 42825887259.0, flows: null},
        {name: 'laptop', detail: '02:00:00:00:00:03', bytes: 9100000000.0, flows: null},
        {name: 'thermostat', detail: '02:00:00:00:00:04', bytes: 4200000.0, flows: null},
    ],
}}};

export const Apps = {args: {content: {
    title: 'Apps used by Ada',
    kind: 'apps',
    from: '2027-01-01T00:00:00-07:00',
    to: '2027-01-01T21:02:07-07:00',
    truncated: false,
    rows: [
        {name: 'google_services', detail: 'system_background', bytes: 200825602.0, flows: 1290},
        {name: 'reddit', detail: 'social_media', bytes: 129739514.0, flows: 339},
        {name: 'netflix', detail: 'streaming', bytes: 47133770.0, flows: 1},
    ],
}}};
