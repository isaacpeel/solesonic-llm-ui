import LeadersCard from './LeadersCard.jsx';

export default {
    title: 'Stats/LeadersCard',
    component: LeadersCard,
};

export const Leaders = {args: {content: {
    title: 'NBA leaders',
    season: '2026-27',
    asOf: '2027-01-02T02:45:42+00:00',
    categories: [
        {
            name: 'Points per game',
            leaders: [
                {player: 'Luka Doncic', team: {abbreviation: 'LAL', name: 'Los Angeles Lakers', color: '552583'}, value: '36.1'},
                {player: 'Victor Wembanyama', team: {abbreviation: 'SA', name: 'San Antonio Spurs', color: '8a8d8f'}, value: '31.7'},
                {
                    player: 'Shai Gilgeous-Alexander',
                    team: {abbreviation: 'OKC', name: 'Oklahoma City Thunder', color: '007ac1'},
                    value: '31.3',
                },
                {player: 'Cooper Flagg', team: {abbreviation: 'DAL', name: 'Dallas Mavericks', color: '00538c'}, value: '28.0'},
                {player: 'Jayson Tatum', team: {abbreviation: 'BOS', name: 'Boston Celtics', color: '007a33'}, value: '27.4'},
            ],
        },
        {
            name: 'Rebounds per game',
            leaders: [
                {player: 'Karl-Anthony Towns', team: {abbreviation: 'NY', name: 'New York Knicks', color: '006bb6'}, value: '13.6'},
                {player: 'Victor Wembanyama', team: {abbreviation: 'SA', name: 'San Antonio Spurs', color: '8a8d8f'}, value: '12.6'},
                {player: 'Domantas Sabonis', team: {abbreviation: 'SAC', name: 'Sacramento Kings', color: '5a2d81'}, value: '12.5'},
                {player: 'Giannis Antetokounmpo', team: {abbreviation: 'MIA', name: 'Miami Heat', color: '98002e'}, value: '12.2'},
                {player: 'Walker Kessler', team: {abbreviation: 'LAL', name: 'Los Angeles Lakers', color: '552583'}, value: '11.4'},
            ],
        },
        {
            name: 'Assists per game',
            leaders: [
                {player: 'Trae Young', team: {abbreviation: 'WSH', name: 'Washington Wizards', color: '002b5c'}, value: '9.1'},
                {player: 'Josh Giddey', team: {abbreviation: 'CHI', name: 'Chicago Bulls', color: 'ce1141'}, value: '8.9'},
                {player: 'Nikola Jokic', team: {abbreviation: 'DEN', name: 'Denver Nuggets', color: '0e2240'}, value: '8.8'},
                {player: 'Davion Mitchell', team: {abbreviation: 'MIA', name: 'Miami Heat', color: '98002e'}, value: '8.5'},
                {player: 'Cooper Flagg', team: {abbreviation: 'DAL', name: 'Dallas Mavericks', color: '00538c'}, value: '8.2'},
            ],
        },
        {
            name: 'Steals per game',
            leaders: [
                {player: 'Dyson Daniels', team: {abbreviation: 'ATL', name: 'Atlanta Hawks', color: 'c8102e'}, value: '3.1'},
                {player: 'Matisse Thybulle', team: {abbreviation: 'LAL', name: 'Los Angeles Lakers', color: '552583'}, value: '2.4'},
                {player: 'Cooper Flagg', team: {abbreviation: 'DAL', name: 'Dallas Mavericks', color: '00538c'}, value: '2.1'},
                {player: 'Paul George', team: {abbreviation: 'BOS', name: 'Boston Celtics', color: '007a33'}, value: '2.0'},
                {player: 'Kris Dunn', team: {abbreviation: 'DEN', name: 'Denver Nuggets', color: '0e2240'}, value: '2.0'},
            ],
        },
        {
            name: 'Blocks per game',
            leaders: [
                {player: 'Victor Wembanyama', team: {abbreviation: 'SA', name: 'San Antonio Spurs', color: '8a8d8f'}, value: '3.8'},
                {player: 'Walker Kessler', team: {abbreviation: 'LAL', name: 'Los Angeles Lakers', color: '552583'}, value: '2.4'},
                {player: 'Donovan Clingan', team: {abbreviation: 'POR', name: 'Portland Trail Blazers', color: 'e03a3e'}, value: '2.1'},
                {player: 'Aday Mara', team: {abbreviation: 'OKC', name: 'Oklahoma City Thunder', color: '007ac1'}, value: '1.7'},
                {player: 'Alex Sarr', team: {abbreviation: 'WSH', name: 'Washington Wizards', color: '002b5c'}, value: '1.6'},
            ],
        },
        {
            name: 'Threes made per game',
            leaders: [
                {player: 'Luka Doncic', team: {abbreviation: 'LAL', name: 'Los Angeles Lakers', color: '552583'}, value: '4.8'},
                {player: 'Stephen Curry', team: {abbreviation: 'GS', name: 'Golden State Warriors', color: '1d428a'}, value: '4.8'},
                {player: 'Desmond Bane', team: {abbreviation: 'ORL', name: 'Orlando Magic', color: '0077c0'}, value: '4.0'},
                {player: 'Lauri Markkanen', team: {abbreviation: 'UTAH', name: 'Utah Jazz', color: '4e2a84'}, value: '3.7'},
                {player: 'Klay Thompson', team: {abbreviation: 'MIA', name: 'Miami Heat', color: '98002e'}, value: '3.5'},
            ],
        },
    ],
}}};
