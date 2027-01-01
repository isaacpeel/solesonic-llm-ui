import GameDetails from './GameDetails.jsx';
import './ScheduleCard.css';
import {gameDetailsOf} from './scheduleGames.js';

const leaders = (points, assists, rebounds) => [
    {category: 'Points', player: points[0], value: points[1]},
    {category: 'Assists', player: assists[0], value: assists[1]},
    {category: 'Rebounds', player: rebounds[0], value: rebounds[1]},
];

const results = (letters) => [...letters].map((result, index) => ({
    result, score: result === 'W' ? '127-117' : '102-129', opponent: ['OKC', 'ATL', 'GS', 'UTAH', 'NY'][index], away: index % 2 === 0,
}));

const team = (abbreviation, overrides) => ({abbreviation, score: '', winner: false, periods: [], leaders: [], injuries: [], lastFive: [], ...overrides});

const magic = {
    leaders: leaders(['F. Wagner', '24.7'], ['F. Wagner', '7.7'], ['W. Carter Jr.', '8.4']),
    injuries: [{player: 'J. Suggs', status: 'Out', reason: 'Ankle'}, {player: 'M. Wagner', status: 'Day-To-Day', reason: 'Knee'}],
};
const pistons = {leaders: leaders(['D. Robinson', '15.1'], ['A. Thompson', '5.8'], ['A. Thompson', '8.4'])};

export default {
    title: 'Schedule/GameDetails',
    component: GameDetails,
    decorators: [(Story) => <div className="schedule-card"><Story/></div>],
    args: {id: 'details', onRetry: () => {}, onPreview: () => {}},
};

export const Upcoming = {
    args: {
        details: gameDetailsOf({
            asOf: '2027-01-02T02:42:00Z', state: 'pre', series: 'Series tied 1-1', away: team('ORL', {...magic, lastFive: results('WLWWL')}), home: team('DET', {...pistons, lastFive: results('LWWLW')}),
        }),
    },
};

export const Live = {
    args: {
        updated: '7:42 PM',
        details: gameDetailsOf({
            asOf: '2027-01-02T02:42:00Z', state: 'in', status: '4:12 - 3rd', away: team('ORL', {...magic, score: '61', periods: ['25', '22', '14']}), home: team('DET', {...pistons, score: '66', periods: ['30', '20', '16']}),
        }),
    },
};

export const Overtime = {
    args: {
        details: gameDetailsOf({
            asOf: '2027-01-02T02:42:00Z', state: 'post', status: 'Final/2OT', series: 'DET leads series 2-1',
            away: team('ORL', {leaders: magic.leaders, score: '131', periods: ['25', '30', '28', '27', '10', '11']}),
            home: team('DET', {leaders: pistons.leaders, score: '136', winner: true, periods: ['30', '24', '26', '30', '10', '16']}),
        }),
    },
};

export const Failed = {args: {failed: true}};
