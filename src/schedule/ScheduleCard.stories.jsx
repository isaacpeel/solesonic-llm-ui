import ScheduleCard from './ScheduleCard.jsx';

const team = (abbreviation, name, record, color, score = '', winner = false) => ({abbreviation, name, record, color, score, winner});

const SPURS = team('SA', 'San Antonio Spurs', '24-9', '8a8d8f');
const WIZARDS = team('WSH', 'Washington Wizards', '12-20', '002b5c');
const MAGIC = team('ORL', 'Orlando Magic', '19-14', '0077c0');
const PISTONS = team('DET', 'Detroit Pistons', '25-8', '1d42ba');
const CLIPPERS = team('LAC', 'Los Angeles Clippers', '15-18', '1d428a');
const RAPTORS = team('TOR', 'Toronto Raptors', '18-15', 'ba0c2f');
const SIXERS = team('PHI', 'Philadelphia 76ers', '17-15', '006bb6');
const BUCKS = team('MIL', 'Milwaukee Bucks', '14-19', '00471b');
const NUGGETS = team('DEN', 'Denver Nuggets', '23-10', '0e2240');
const BLAZERS = team('POR', 'Portland Trail Blazers', '16-17', 'e03a3e');

const game = (id, minutesFromNow, away, home, overrides = {}) => ({
    id, start: new Date(Date.now() + minutesFromNow * 60000).toISOString(), timeSet: true, day: '', state: 'pre', status: '',
    away, home, venue: '', broadcasts: [], note: '', ...overrides,
});

const content = (games, title = 'NBA schedule') => ({title, timeZone: 'America/Denver', asOf: new Date().toISOString(), games});

const upcoming = [
    game('1', 30, SPURS, WIZARDS, {venue: 'Capital One Arena, Washington', broadcasts: ['NBA TV', 'DAZN SAS', 'MNMT']}),
    game('2', 60, MAGIC, PISTONS, {venue: 'Little Caesars Arena, Detroit'}),
    game('3', 60, CLIPPERS, RAPTORS, {venue: 'Scotiabank Arena, Toronto', broadcasts: ['NBA League Pass', 'ClipperVision']}),
    game('4', 90, SIXERS, BUCKS, {venue: 'Fiserv Forum, Milwaukee', broadcasts: ['NBA League Pass', 'MyMi']}),
];

export default {
    title: 'Schedule/ScheduleCard',
    component: ScheduleCard,
};

export const Upcoming = {args: {content: content(upcoming)}};

export const LiveAndFinished = {
    args: {
        content: content([
            game('5', -150, {...SPURS, score: '118', winner: true}, {...WIZARDS, score: '104'}, {state: 'post', status: 'Final'}),
            game('6', -60, {...MAGIC, score: '61'}, {...PISTONS, score: '66'}, {state: 'in', status: '4:12 - 3rd', broadcasts: ['ESPN'], note: 'NBA Cup - Group Play'}),
            game('7', 60, NUGGETS, BLAZERS, {status: 'Postponed'}),
            ...upcoming.slice(3),
        ]),
    },
};

export const LongList = {
    args: {
        content: content(Array.from({length: 10}, (_, index) => game(`g${index}`, 60 + index * 2880, index % 2 ? NUGGETS : BLAZERS, index % 2 ? BLAZERS : NUGGETS,
            {venue: 'Ball Arena, Denver', broadcasts: ['Altitude']}))),
    },
};
