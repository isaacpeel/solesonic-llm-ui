import {act, fireEvent, render, screen, within} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';

vi.mock('../../src/service/GameService.js', () => ({getBoxScore: vi.fn(), getGameDetails: vi.fn()}));

import ChatMessage from '../../src/chat/message/ChatMessage.jsx';
import {LIVE_REFRESH_MILLISECONDS} from '../../src/hooks/useGamePolling.js';
import {getBoxScore} from '../../src/service/GameService.js';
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
        vi.useFakeTimers();
        vi.clearAllMocks();
        getBoxScore.mockReturnValue(new Promise(() => {}));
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

    describe('of a live game', () => {
        const DAL = 'Dallas Mavericks';
        const refreshed = (score, points, overrides = {}) => {
            const fresh = (abbreviation, total) => ({
                abbreviation, score: total, winner: false, periods: ['26', '38', '16'], totals: ['', total, '30-58'], didNotPlay: [],
                players: [player(`${abbreviation} Starter`, true, '17', points, '2-5')],
            });

            return {id: '1', state: 'in', status: '2:00 - 3rd', asOf: '2027-01-02T02:52:00Z', columns: boxScore().columns, away: fresh('DAL', score), home: fresh('HOU', '66'), ...overrides};
        };
        const flashing = () => [...document.querySelectorAll('.stats-flash')].map(({textContent}) => textContent);
        const settle = () => act(async () => {});
        const wait = (times = 1) => act(() => vi.advanceTimersByTimeAsync(LIVE_REFRESH_MILLISECONDS * times));

        it('follows the game and flashes only what changed', async () => {
            getBoxScore.mockResolvedValueOnce(refreshed('82', '8')).mockResolvedValueOnce(refreshed('85', '8')).mockResolvedValue(refreshed('85', '8'));
            render(<BoxScoreCard content={boxScore()}/>);
            await settle();
            expect(getBoxScore).toHaveBeenCalledWith('1');
            expect(screen.getByText('2:00 - 3rd')).not.toBeNull();
            expect(screen.getByRole('button', {name: DAL})).not.toBeNull();
            expect(cellsOf(/Dallas Mavericks/).at(-1)).toBe('82');
            expect(flashing()).toEqual([]);

            await wait();
            expect(cellsOf(/Dallas Mavericks/).at(-1)).toBe('85');
            expect(flashing()).toEqual(['85', '85']);

            fireEvent.click(screen.getByRole('button', {name: 'Houston Rockets'}));
            expect(flashing()).toEqual(['85']);
        });

        it('flashes a number each time it changes', async () => {
            getBoxScore.mockResolvedValueOnce(refreshed('82', '8')).mockResolvedValueOnce(refreshed('82', '10')).mockResolvedValue(refreshed('82', '12'));
            render(<BoxScoreCard content={boxScore()}/>);
            await settle();
            await wait();
            const first = document.querySelector('.stats-flash');
            await wait();
            expect(flashing()).toEqual(['12']);
            expect(document.querySelector('.stats-flash')).not.toBe(first);
        });

        it('stops at the end of the game, and when the card is gone', async () => {
            getBoxScore.mockResolvedValueOnce(refreshed('82', '8')).mockResolvedValue(refreshed('99', '20', {state: 'post', status: 'Final'}));
            const {unmount} = render(<BoxScoreCard content={boxScore()}/>);
            await settle();
            await wait();
            expect(screen.getByText('Final')).not.toBeNull();
            expect(screen.queryByText('Live')).toBeNull();
            await wait(3);
            expect(getBoxScore).toHaveBeenCalledTimes(2);
            unmount();

            getBoxScore.mockResolvedValue(refreshed('82', '8'));
            const again = render(<BoxScoreCard content={boxScore()}/>);
            await settle();
            again.unmount();
            await wait(3);
            expect(getBoxScore).toHaveBeenCalledTimes(3);
        });

        it('keeps what it shows through a failure and tries again', async () => {
            getBoxScore.mockRejectedValueOnce(new Error('502')).mockResolvedValue(refreshed('90', '8'));
            render(<BoxScoreCard content={boxScore()}/>);
            await settle();
            expect(cellsOf(/Dallas Mavericks/).at(-1)).toBe('80');
            await wait();
            expect(cellsOf(/Dallas Mavericks/).at(-1)).toBe('90');
        });

        it('is read at once when the user returns to the page, and not again once the game is over', async () => {
            const hidden = vi.spyOn(document, 'hidden', 'get');
            const visibility = vi.spyOn(document, 'visibilityState', 'get');
            const show = (visible) => act(async () => {
                hidden.mockReturnValue(!visible);
                visibility.mockReturnValue(visible ? 'visible' : 'hidden');
                document.dispatchEvent(new Event('visibilitychange'));
            });

            try {
                getBoxScore.mockResolvedValueOnce(refreshed('82', '8')).mockResolvedValueOnce(refreshed('90', '8'))
                    .mockResolvedValue(refreshed('99', '20', {state: 'post', status: 'Final'}));
                render(<BoxScoreCard content={boxScore()}/>);
                await settle();

                await show(false);
                await wait(2);
                expect(getBoxScore).toHaveBeenCalledTimes(1);

                await show(true);
                expect(getBoxScore).toHaveBeenCalledTimes(2);
                expect(cellsOf(/Dallas Mavericks/).at(-1)).toBe('90');

                await wait();
                expect(getBoxScore).toHaveBeenCalledTimes(3);
                expect(screen.getByText('Final')).not.toBeNull();

                await show(false);
                await show(true);
                expect(getBoxScore).toHaveBeenCalledTimes(3);
            } finally {
                hidden.mockRestore();
                visibility.mockRestore();
            }
        });

        it('is not read for a finished game', async () => {
            render(<BoxScoreCard content={boxScore({state: 'post', status: 'Final'})}/>);
            await wait(2);
            expect(getBoxScore).not.toHaveBeenCalled();
        });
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
