import {render, screen, fireEvent, waitFor} from '@testing-library/react';
import {describe, it, vi, expect, beforeEach} from 'vitest';
import {MemoryRouter} from 'react-router';

vi.mock('../../src/service/InterestService.js', async (importOriginal) => {
    const original = await importOriginal();

    return {
        ...original,
        default: {
            acceptOffer: vi.fn(),
            declineOffer: vi.fn(),
        },
    };
});

import InlineInterestOffer from '../../src/interests/InlineInterestOffer.jsx';
import interestService from '../../src/service/InterestService.js';
import {ApiError} from '../../src/client/ApiClient.js';

const OFFER = {id: 'offer-1', label: 'Formula 1'};

function renderCard(onRemove = vi.fn()) {
    render(
        <MemoryRouter>
            <InlineInterestOffer offer={OFFER} onRemove={onRemove} failureVisibleMilliseconds={50}/>
        </MemoryRouter>
    );

    return onRemove;
}

beforeEach(() => {
    vi.clearAllMocks();
    interestService.acceptOffer.mockResolvedValue({id: 'agent-1'});
    interestService.declineOffer.mockResolvedValue(null);
});

describe('InlineInterestOffer', () => {
    it('first asks only a yes or no question', () => {
        renderCard();

        expect(screen.getByText(/Would you like to be updated about/).textContent).toContain('Formula 1');
        expect(screen.getByRole('button', {name: 'Yes'})).toBeTruthy();
        expect(screen.getByRole('button', {name: 'No'})).toBeTruthy();
        expect(screen.queryByRole('radio')).toBeNull();
        expect(screen.queryByRole('button', {name: 'Subscribe'})).toBeNull();
    });

    it('no declines the offer and removes the card', () => {
        const onRemove = renderCard();

        fireEvent.click(screen.getByRole('button', {name: 'No'}));

        expect(onRemove).toHaveBeenCalledTimes(1);
        expect(interestService.declineOffer).toHaveBeenCalledWith('offer-1');
    });

    it('yes shows the subscription options without subscribing yet', () => {
        renderCard();

        fireEvent.click(screen.getByRole('button', {name: 'Yes'}));

        expect(screen.getByRole('radio', {name: 'Daily'}).checked).toBe(true);
        expect(screen.getByRole('radio', {name: 'Weekly'}).checked).toBe(false);
        expect(interestService.acceptOffer).not.toHaveBeenCalled();
    });

    it('cancel goes back to the question', () => {
        renderCard();

        fireEvent.click(screen.getByRole('button', {name: 'Yes'}));
        fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));

        expect(screen.getByRole('button', {name: 'Yes'})).toBeTruthy();
        expect(interestService.declineOffer).not.toHaveBeenCalled();
    });

    it('subscribe accepts with the chosen cadence and confirms', async () => {
        renderCard();

        fireEvent.click(screen.getByRole('button', {name: 'Yes'}));
        fireEvent.click(screen.getByRole('radio', {name: 'Weekly'}));
        fireEvent.click(screen.getByRole('button', {name: 'Subscribe'}));

        await waitFor(() => expect(screen.getByText(/Subscribed to/)).toBeTruthy());
        expect(interestService.acceptOffer).toHaveBeenCalledWith('offer-1', 'WEEKLY');
        expect(screen.getByRole('link', {name: 'Manage'}).getAttribute('href')).toBe('/settings/interests');
    });

    it('a failed subscribe explains why and then removes the card', async () => {
        interestService.acceptOffer.mockRejectedValue(new ApiError({message: 'limit', status: 409, code: 'AGENT_LIMIT_REACHED'}));
        const onRemove = renderCard();

        fireEvent.click(screen.getByRole('button', {name: 'Yes'}));
        fireEvent.click(screen.getByRole('button', {name: 'Subscribe'}));

        await waitFor(() => expect(screen.getByText(/as many interests as you can/)).toBeTruthy());
        expect(onRemove).not.toHaveBeenCalled();

        await waitFor(() => expect(onRemove).toHaveBeenCalledTimes(1));
    });
});
