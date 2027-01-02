import {fireEvent, render, screen, within} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';

import ChatMessage from '../../src/chat/message/ChatMessage.jsx';
import BoxScoreCard from '../../src/stats/BoxScoreCard.jsx';

const player = (name, starter, ...stats) => ({name, position: 'G', starter, stats});

const side = (abbreviation, name, overrides = {}) => ({
    abbreviation, name, color: '0e2240', record: '19-13', score: '80', winner: false, periods: ['26', '38', '16'], totals: ['', '80', '30-58'],
    players: [player(`${abbreviation} Starter`, true, '17', '6', '2-5'), player(`${abbreviation} Sub`, false, '18', '15', '6-9')],
    didNotPlay: [`${abbreviation} Rested`], ...overrides,
});

const boxScore = (overrides = {}) => ({
    title: 'Dallas Mavericks at Houston Rockets', timeZone: 'America/Denver', asOf: '2027-01-02T02:50:00+00:00', id: '1', day: '2027-01-01',
    start: '2027-01-02T01:30Z', state: 'in', status: '4:59 - 3rd', venue: 'Toyota Center',
    columns: [{label: 'MIN', name: 'Minutes'}, {label: 'PTS', name: 'Points'}, {label: 'FG', name: 'Field Goals Made/Attempted'}],
    away: side('DAL', 'Dallas Mavericks'), home: side('HOU', 'Houston Rockets', {score: '66'}), ...overrides,
});

const cellsOf = (name) => within(screen.getByRole('rowheader', {name}).closest('tr')).getAllByRole('cell').map(({textContent}) => textContent);

describe('BoxScoreCard', () => {
    beforeEach(() => {
        vi.useFakeTimers({toFake: ['Date']});
        vi.setSystemTime(new Date('2027-01-02T02:51:00Z'));
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('shows each team of a live game', () => {
        render(<BoxScoreCard content={boxScore()}/>);

        expect(screen.getByRole('region', {name: 'Dallas Mavericks at Houston Rockets'})).not.toBeNull();
        expect(screen.getByText('Live')).not.toBeNull();
        expect(screen.getByText('Fri, Jan 1 · Toyota Center')).not.toBeNull();
        expect(screen.getByText('As of Jan 1, 7:50 PM MST')).not.toBeNull();
        expect(cellsOf(/Dallas Mavericks/)).toEqual(['26', '38', '16', '–', '80']);
        expect(cellsOf(/DAL Sub/)).toEqual(['18', '15', '6-9']);
        expect(cellsOf('Team')).toEqual(['', '80', '30-58']);
        expect(screen.getByText('Did not play: DAL Rested')).not.toBeNull();

        fireEvent.click(screen.getByRole('button', {name: 'Houston Rockets'}));
        expect(cellsOf(/HOU Starter/)).toEqual(['17', '6', '2-5']);
        expect(screen.queryByText(/DAL Starter/)).toBeNull();
    });

    it('is not live any more once it is old', () => {
        vi.setSystemTime(new Date('2027-01-02T05:00:00Z'));
        render(<BoxScoreCard content={boxScore()}/>);

        expect(screen.queryByText('Live')).toBeNull();
        expect(screen.getByText(/^As of/)).not.toBeNull();
    });

    it('shows who won a finished game, and its overtime', () => {
        render(<BoxScoreCard content={boxScore({
            state: 'post', status: 'Final/OT', away: side('DAL', 'Dallas Mavericks', {winner: true, periods: ['20', '20', '20', '20', '12'], score: '92'}),
        })}/>);

        expect(screen.getByText('Final/OT')).not.toBeNull();
        expect(screen.getByRole('columnheader', {name: 'OT'})).not.toBeNull();
        expect(cellsOf(/Dallas Mavericks/).at(-1)).toBe('92 (won)');
        expect(screen.queryByText(/^As of/)).toBeNull();
    });

    it('is drawn in a chat message, and not when it cannot be read', () => {
        const message = (content) => ({type: 'ASSISTANT', messageId: 'm1', text: '', activities: [{messageId: 'a1', activityType: 'box-score', content}]});
        const {rerender} = render(<ChatMessage message={message(boxScore())}/>);
        expect(screen.getByTestId('box-score-card')).not.toBeNull();

        rerender(<ChatMessage message={message({columns: [null], away: 'x', timeZone: 'Mars/Olympus'})}/>);
        expect(screen.queryByTestId('box-score-card')).toBeNull();
    });
});
