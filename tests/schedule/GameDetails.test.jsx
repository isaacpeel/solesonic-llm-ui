import {act, fireEvent, render, screen, within} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';

vi.mock('../../src/service/GameService.js', () => ({getGameDetails: vi.fn()}));

import ScheduleCard from '../../src/schedule/ScheduleCard.jsx';
import {getGameDetails} from '../../src/service/GameService.js';
import {LIVE_REFRESH_MILLISECONDS} from '../../src/hooks/useGamePolling.js';
import {periodLabel} from '../../src/schedule/scheduleGames.js';

const team = (abbreviation, name) => ({abbreviation, name, record: '', color: '', score: '', winner: false});

const game = (id) => ({
    id, start: '2027-01-02T00:30Z', timeSet: true, day: '2027-01-01', state: 'pre', status: '',
    away: team('ORL', 'Orlando Magic'), home: team('DET', 'Detroit Pistons'), venue: '', broadcasts: [], note: '',
});

const content = {title: 'NBA schedule', timeZone: 'America/Denver', asOf: '2027-01-01T22:06:00Z', games: [game('1'), game('2')]};

const side = (abbreviation, overrides = {}) => ({abbreviation, score: '', winner: false, periods: [], leaders: [], injuries: [], lastFive: [], ...overrides});

const upcoming = {
    state: 'pre', status: '', asOf: '2027-01-01T22:10:00Z', series: 'Series tied 1-1',
    away: side('ORL', {injuries: [{player: 'J. Suggs', status: 'Out', reason: 'Ankle'}]}),
    home: side('DET', {lastFive: [{result: 'W', score: '127-117', opponent: 'OKC', away: true}]}),
};

const live = (score) => ({
    state: 'in', status: '4:12 - 3rd', asOf: '2027-01-02T01:30:00Z', series: '',
    away: side('ORL', {score, periods: ['25', '22']}), home: side('DET', {score: '66', periods: ['30', '20']}),
});

const open = async (index = 0) => {
    fireEvent.click(screen.getAllByRole('button', {name: 'Details of Orlando Magic at Detroit Pistons'})[index]);
    await act(async () => {});
};

describe('the details of a game', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.clearAllMocks();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('are read when the game is opened, one game at a time', async () => {
        getGameDetails.mockResolvedValue(upcoming);
        render(<ScheduleCard content={content}/>);
        expect(getGameDetails).not.toHaveBeenCalled();

        await open();
        expect(getGameDetails).toHaveBeenCalledWith('1');
        expect(screen.getByText('Out · Ankle')).not.toBeNull();
        expect(screen.getByText('None reported')).not.toBeNull();
        expect(screen.getByText('@ OKC')).not.toBeNull();
        expect(screen.getByText('Series tied 1-1')).not.toBeNull();

        await open(1);
        const [first, second] = screen.getAllByRole('button', {name: /^Details of/});
        expect([first, second].map((button) => button.getAttribute('aria-expanded'))).toEqual(['false', 'true']);

        await open(1);
        expect(screen.queryByText('Series tied 1-1')).toBeNull();
    });

    it('bring an old card up to date and follow a live game until it is closed', async () => {
        getGameDetails.mockResolvedValueOnce(live('61')).mockResolvedValue(live('64'));
        render(<ScheduleCard content={content}/>);

        await open();
        expect(screen.getByText('Live')).not.toBeNull();
        expect(screen.getByText('Updated 6:30 PM')).not.toBeNull();
        expect(within(screen.getByRole('table')).getByText('61')).not.toBeNull();

        await act(() => vi.advanceTimersByTimeAsync(LIVE_REFRESH_MILLISECONDS));
        expect(within(screen.getByRole('table')).getByText('64')).not.toBeNull();

        await open();
        await act(() => vi.advanceTimersByTimeAsync(LIVE_REFRESH_MILLISECONDS * 3));
        expect(getGameDetails).toHaveBeenCalledTimes(2);
        expect(screen.queryByText('Live')).toBeNull();
    });

    it('can be tried again', async () => {
        getGameDetails.mockRejectedValueOnce(new Error('502')).mockResolvedValue(upcoming);
        render(<ScheduleCard content={content}/>);

        await open();
        fireEvent.click(screen.getByRole('button', {name: 'Try again'}));
        await act(async () => {});
        expect(screen.getByText('Series tied 1-1')).not.toBeNull();
    });

    it('offer a preview only before the game, and only where one can be asked for', async () => {
        const onPreviewGame = vi.fn();
        getGameDetails.mockResolvedValueOnce(upcoming).mockResolvedValue(live('61'));
        render(<ScheduleCard content={content} onPreviewGame={onPreviewGame}/>);

        await open();
        fireEvent.click(screen.getByRole('button', {name: 'Preview this game'}));
        expect(onPreviewGame).toHaveBeenCalledWith('Preview the Orlando Magic at Detroit Pistons game on Friday, January 1.');

        await open(1);
        expect(screen.queryByRole('button', {name: 'Preview this game'})).toBeNull();
    });

    it('name quarters and overtimes', () => {
        expect([0, 3, 4, 5].map(periodLabel)).toEqual(['Q1', 'Q4', 'OT', '2OT']);
    });
});
