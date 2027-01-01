import {fireEvent, render, screen, within} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';

import ScheduleCard from '../../src/schedule/ScheduleCard.jsx';
import ChatMessage from '../../src/chat/message/ChatMessage.jsx';

const team = (abbreviation, name, overrides = {}) => ({abbreviation, name, record: '', color: '0e2240', score: '', winner: false, ...overrides});

const game = (overrides = {}) => ({
    id: 'g1', start: '2027-01-01T22:00Z', timeSet: true, day: '2027-01-01', state: 'pre', status: '',
    away: team('SA', 'San Antonio Spurs', {record: '24-9'}), home: team('WSH', 'Washington Wizards'),
    venue: 'Capital One Arena, Washington', broadcasts: ['NBA TV', 'MNMT'], note: '', ...overrides,
});

const schedule = (...games) => ({title: 'NBA schedule', timeZone: 'America/Denver', asOf: '2027-01-01T22:06:00+00:00', games});

describe('ScheduleCard', () => {
    beforeEach(() => {
        vi.useFakeTimers({toFake: ['Date']});
        vi.setSystemTime(new Date('2027-01-01T22:06:00Z'));
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('shows a game in the zone of the card', () => {
        render(<ScheduleCard content={schedule(game())}/>);

        const card = screen.getByRole('region', {name: 'NBA schedule'});
        expect(within(card).getByText('3:00 PM')).not.toBeNull();
        expect(within(card).getByText('1 game · MST')).not.toBeNull();
        expect(within(card).getByText('Friday, January 1')).not.toBeNull();
        expect(within(card).getByText('Today')).not.toBeNull();
        expect(within(card).getByText('24-9')).not.toBeNull();
        expect(within(card).getByText('NBA TV, MNMT')).not.toBeNull();
        expect(within(card).getByRole('listitem').textContent).toContain('Away: San Antonio Spurs');
    });

    it('puts a late game on the day it is for the user', () => {
        render(<ScheduleCard content={schedule(game({start: '2027-01-02T03:00Z'}), game({id: 'g2', start: '2027-01-02T20:00Z'}))}/>);

        expect(screen.getAllByRole('heading', {level: 4}).map(({textContent}) => textContent)).toEqual(['Friday, January 1Today', 'Saturday, January 2']);
    });

    it('keeps the date of a game whose time is not set', () => {
        render(<ScheduleCard content={schedule(game({start: '2027-01-05T05:00Z', day: '2027-01-05', timeSet: false}))}/>);

        expect(screen.getByText('TBD')).not.toBeNull();
        expect(screen.getByText('Tuesday, January 5')).not.toBeNull();
    });

    it('marks a live game while its score is fresh and always says how old it is', () => {
        const live = schedule(game({state: 'in', status: 'Halftime', away: team('SA', 'San Antonio Spurs', {score: '0'})}));
        const {rerender} = render(<ScheduleCard content={live}/>);

        expect(screen.getByText('Live')).not.toBeNull();
        expect(screen.getByText('0')).not.toBeNull();
        expect(screen.getByText('Scores as of 3:06 PM MST')).not.toBeNull();

        vi.setSystemTime(new Date('2027-01-02T22:06:00Z'));
        rerender(<ScheduleCard content={{...live}}/>);

        expect(screen.queryByText('Live')).toBeNull();
        expect(screen.getByText(/^Scores as of Jan 1/)).not.toBeNull();
    });

    it('shows who won, and why a game has no score', () => {
        render(<ScheduleCard content={schedule(
            game({state: 'post', status: 'Final', away: team('SA', 'Spurs', {score: '118', winner: true}), home: team('WSH', 'Wizards', {score: '104'})}),
            game({id: 'g2', state: 'post', status: 'Postponed'}),
        )}/>);

        const [final, postponed] = screen.getAllByRole('listitem');
        expect(within(final).getByText(/^118/).textContent).toBe('118 (won)');
        expect(within(final).queryByText('NBA TV, MNMT')).toBeNull();
        expect(within(postponed).getByText('Postponed')).not.toBeNull();
    });

    it('folds a long list', () => {
        render(<ScheduleCard content={schedule(...Array.from({length: 9}, (_, index) => game({id: `g${index}`})))}/>);

        expect(screen.getAllByRole('listitem')).toHaveLength(6);
        fireEvent.click(screen.getByRole('button', {name: 'Show all 9 games'}));
        expect(screen.getAllByRole('listitem')).toHaveLength(9);
    });

    it('ignores what it cannot read', () => {
        const {container} = render(<ScheduleCard content={{timeZone: 'Mars/Olympus', games: [null, {id: 'x'}, game({start: 'soon'})]}}/>);

        expect(container.textContent).toBe('');
    });

    it('is above the reply in a chat message', () => {
        const activities = [{messageId: 'a1', activityType: 'schedule', content: schedule(game())}];
        render(<ChatMessage message={{type: 'ASSISTANT', messageId: 'm1', text: 'One game today.', activities}}/>);

        const card = screen.getByTestId('schedule-card');
        expect(card.compareDocumentPosition(screen.getByText('One game today.')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });
});
