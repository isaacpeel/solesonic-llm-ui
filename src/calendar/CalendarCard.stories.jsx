import CalendarCard from './CalendarCard.jsx';
import {localDay} from './calendarAgenda.js';

const pad = (value) => String(value).padStart(2, '0');

const at = (offsetMinutes) => {
    const date = new Date(Date.now() + offsetMinutes * 60000);
    const zone = -date.getTimezoneOffset();

    return `${localDay(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}:00${zone < 0 ? '-' : '+'}${pad(Math.floor(Math.abs(zone) / 60))}:${pad(Math.abs(zone) % 60)}`;
};

const dayFromNow = (days) => localDay(new Date(Date.now() + days * 86400000));

export default {
    title: 'Calendar/CalendarCard',
    component: CalendarCard,
};

export const Today = {
    args: {
        content: {
            from: dayFromNow(0), to: dayFromNow(0), cutShort: false,
            events: [
                {id: '1', title: 'Conference', allDay: true, start: dayFromNow(-2), end: dayFromNow(4), guests: []},
                {id: '2', title: 'Dentist', start: at(-120), end: at(-90), guests: []},
                {id: '3', title: 'Design review', start: at(-10), end: at(35), guests: ['Dana Reyes', 'Sam Okafor'], link: 'https://www.google.com/calendar/event?eid=3'},
                {id: '4', title: 'Gymnastics', start: at(90), end: at(135), location: 'Leaps Gymnastics, 100 Main St, Springfield, CO 80000, USA', guests: ['Dana Reyes', 'Sam Okafor', 'Lee Park', 'Ana Silva', 'Jo Brandt']},
            ],
        },
    },
};

export const Week = {
    args: {
        content: {
            from: '2027-01-11', to: '2027-01-17', cutShort: false,
            events: Array.from({length: 12}, (_, index) => ({
                id: `${index}`, title: ['Standup', 'Lunch with Sam', 'Project sync'][index % 3], guests: index % 3 === 1 ? ['Sam Okafor'] : [],
                start: `2027-01-${11 + Math.floor(index / 3)}T${pad(9 + (index % 3) * 3)}:00:00-07:00`,
                end: `2027-01-${11 + Math.floor(index / 3)}T${pad(10 + (index % 3) * 3)}:00:00-07:00`,
            })),
        },
    },
};
