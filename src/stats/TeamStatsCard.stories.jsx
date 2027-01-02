import TeamStatsCard from './TeamStatsCard.jsx';

export default {
    title: 'Stats/TeamStatsCard',
    component: TeamStatsCard,
};

export const Team = {args: {content: {
    title: 'Denver Nuggets',
    season: '2026-27',
    asOf: '2027-01-02T02:45:42+00:00',
    teams: [
        {
            abbreviation: 'DEN',
            name: 'Denver Nuggets',
            color: '0e2240',
            record: '19-13',
            standing: '2nd in Northwest Division',
            stats: [
                {label: 'PTS', name: 'Points per game', value: '116.1'},
                {label: 'REB', name: 'Rebounds per game', value: '41.6'},
                {label: 'AST', name: 'Assists per game', value: '28.1'},
                {label: 'STL', name: 'Steals per game', value: '9.6'},
                {label: 'BLK', name: 'Blocks per game', value: '4.6'},
                {label: 'TO', name: 'Turnovers per game', value: '13.0'},
                {label: 'FG%', name: 'Field goal percentage', value: '48.3'},
                {label: '3P%', name: 'Three-point percentage', value: '35.3'},
                {label: 'FT%', name: 'Free throw percentage', value: '81.9'},
            ],
        },
    ],
}}};

export const Comparison = {args: {content: {
    title: 'Team comparison',
    season: '2026-27',
    asOf: '2027-01-02T02:45:42+00:00',
    teams: [
        {
            abbreviation: 'DEN',
            name: 'Denver Nuggets',
            color: '0e2240',
            record: '19-13',
            standing: '2nd in Northwest Division',
            stats: [
                {label: 'PTS', name: 'Points per game', value: '116.1'},
                {label: 'REB', name: 'Rebounds per game', value: '41.6'},
                {label: 'AST', name: 'Assists per game', value: '28.1'},
                {label: 'STL', name: 'Steals per game', value: '9.6'},
                {label: 'BLK', name: 'Blocks per game', value: '4.6'},
                {label: 'TO', name: 'Turnovers per game', value: '13.0'},
                {label: 'FG%', name: 'Field goal percentage', value: '48.3'},
                {label: '3P%', name: 'Three-point percentage', value: '35.3'},
                {label: 'FT%', name: 'Free throw percentage', value: '81.9'},
            ],
        },
        {
            abbreviation: 'BOS',
            name: 'Boston Celtics',
            color: '007a33',
            record: '25-8',
            standing: '1st in Atlantic Division',
            stats: [
                {label: 'PTS', name: 'Points per game', value: '114.8'},
                {label: 'REB', name: 'Rebounds per game', value: '45.4'},
                {label: 'AST', name: 'Assists per game', value: '27.2'},
                {label: 'STL', name: 'Steals per game', value: '8.7'},
                {label: 'BLK', name: 'Blocks per game', value: '4.5'},
                {label: 'TO', name: 'Turnovers per game', value: '14.0'},
                {label: 'FG%', name: 'Field goal percentage', value: '45.6'},
                {label: '3P%', name: 'Three-point percentage', value: '37.8'},
                {label: 'FT%', name: 'Free throw percentage', value: '75.8'},
            ],
        },
    ],
}}};
