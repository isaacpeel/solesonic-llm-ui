import {fireEvent, render, screen, within} from '@testing-library/react';
import {describe, expect, it} from 'vitest';

import ChatMessage from '../../src/chat/message/ChatMessage.jsx';
import LeadersCard from '../../src/stats/LeadersCard.jsx';
import PlayerCard from '../../src/stats/PlayerCard.jsx';
import StandingsCard from '../../src/stats/StandingsCard.jsx';
import TeamStatsCard from '../../src/stats/TeamStatsCard.jsx';

const DENVER = {abbreviation: 'DEN', name: 'Denver Nuggets', color: '0e2240'};
const BOSTON = {abbreviation: 'BOS', name: 'Boston Celtics', color: '007a33'};

const stat = (label, name, value, career = '') => ({label, name, value, career});

const standing = (team, seed, overrides = {}) => ({
    ...team, seed, wins: '19', losses: '13', winPercent: '.594', gamesBehind: '9.5', lastTen: '7-3', streak: 'W1', asked: false, ...overrides,
});

const standings = {
    title: 'NBA standings', season: '2026-27',
    conferences: [
        {name: 'Eastern Conference', teams: [standing(BOSTON, '1')]},
        {name: 'Western Conference', teams: [standing(DENVER, '6', {asked: true})]},
    ],
};

const player = (overrides = {}) => ({
    id: '1', name: 'Nikola Jokic', jersey: '15', position: 'Center', team: DENVER, height: '6\' 11"', weight: '284 lbs', age: '31',
    experience: '', draft: '', birthplace: 'Sombor, Serbia',
    stats: [stat('PTS', 'Points per game', '23.4', '22.3'), stat('TO', 'Turnovers per game', '3.6'), stat('GP', 'Games played', '32')],
    games: [{day: '2026-12-31', away: true, opponent: 'MIN', result: 'W', score: '123-114', stats: [stat('PTS', 'Points', '19')]}],
    ...overrides,
});

const players = (...values) => ({title: 'Player comparison', season: '2026-27', players: values});

describe('StandingsCard', () => {
    it('switches between conferences', () => {
        render(<StandingsCard content={standings}/>);

        expect(screen.getByRole('region', {name: 'NBA standings'})).not.toBeNull();
        expect(within(screen.getByRole('table', {name: 'Eastern Conference'})).getByText('Boston Celtics')).not.toBeNull();

        fireEvent.click(screen.getByRole('button', {name: 'Western'}));
        const row = within(screen.getByRole('table', {name: 'Western Conference'})).getByText('Denver Nuggets').closest('tr');
        expect(row.dataset.asked).toBe('true');
        expect(row.dataset.zoneEnd).toBe('playoffs');
        expect(row.textContent).toContain('9.5');
    });

    it('has no switch for one conference', () => {
        render(<StandingsCard content={{...standings, conferences: standings.conferences.slice(1)}}/>);

        expect(screen.getByRole('region', {name: 'Western Conference'})).not.toBeNull();
        expect(screen.queryByRole('button')).toBeNull();
    });
});

describe('PlayerCard', () => {
    it('shows a player', () => {
        render(<PlayerCard content={players(player())}/>);

        const card = screen.getByTestId('player-card');
        expect(within(card).getByText('Denver Nuggets · #15 · Center')).not.toBeNull();
        expect(within(card).getByText('Career 22.3')).not.toBeNull();
        expect(within(card).getByText('Sombor, Serbia')).not.toBeNull();
        expect(within(card).queryByText('Draft')).toBeNull();
        expect(within(card).getByRole('rowheader').textContent).toBe('at MINThu, Dec 31');
        expect(within(card).getByText('W').closest('td').textContent).toBe('W 123-114');
    });

    it('compares players and marks the better number', () => {
        const other = player({id: '2', name: 'Jayson Tatum', team: BOSTON, stats: [stat('PTS', 'Points per game', '27.4'), stat('TO', 'Turnovers per game', '2.9'), stat('GP', 'Games played', '30')]});
        render(<PlayerCard content={players(player(), other)}/>);

        const cells = (name) => within(screen.getByRole('rowheader', {name}).closest('tr')).getAllByRole('cell').map(({textContent}) => textContent);
        expect(cells('Points per game')).toEqual(['23.4', '27.4 (best)']);
        expect(cells('Turnovers per game')).toEqual(['3.6', '2.9 (best)']);
        expect(cells('Games played')).toEqual(['32', '30']);
    });
});

describe('TeamStatsCard', () => {
    const team = (side, points) => ({...side, record: '19-13', standing: '2nd in Northwest Division', stats: [stat('PTS', 'Points per game', points)]});

    it('shows a team, or compares teams', () => {
        const {rerender} = render(<TeamStatsCard content={{title: 'Denver Nuggets', season: '2026-27', teams: [team(DENVER, '116.1')]}}/>);
        expect(screen.getByText('19-13 · 2nd in Northwest Division')).not.toBeNull();

        rerender(<TeamStatsCard content={{title: 'Team comparison', season: '2026-27', teams: [team(DENVER, '116.1'), team(BOSTON, '114.8')]}}/>);
        expect(screen.getByText('116.1').closest('td').dataset.best).toBe('true');
    });
});

describe('LeadersCard', () => {
    it('lists the leaders of each category', () => {
        render(<LeadersCard content={{title: 'NBA leaders', season: '2026-27', categories: [{name: 'Points per game', leaders: [{player: 'Nikola Jokic', team: DENVER, value: '23.4'}]}]}}/>);

        expect(screen.getByRole('heading', {name: 'Points per game'})).not.toBeNull();
        expect(screen.getByRole('listitem').textContent).toBe('DENNikola Jokic23.4');
    });
});

describe('statistics cards in a chat message', () => {
    it.each([
        ['standings', standings, 'standings-card'],
        ['player', players(player()), 'player-card'],
        ['team-stats', {teams: [{...DENVER, stats: [stat('PTS', 'Points per game', '1')]}]}, 'team-stats-card'],
        ['leaders', {categories: [{name: 'Points', leaders: [{player: 'A', value: '1'}]}]}, 'leaders-card'],
    ])('draws %s', (activityType, content, testId) => {
        render(<ChatMessage message={{type: 'ASSISTANT', messageId: 'm1', text: '', activities: [{messageId: 'a1', activityType, content}]}}/>);

        expect(screen.getByTestId(testId)).not.toBeNull();
    });

    it.each([[StandingsCard, 'conferences'], [PlayerCard, 'players'], [TeamStatsCard, 'teams'], [LeadersCard, 'categories']])('ignores what it cannot read', (Card, list) => {
        const {container} = render(<Card content={{[list]: [null, 'x', {name: 'x'}]}}/>);

        expect(container.textContent).toBe('');
    });
});
