import {renderHook, act, waitFor} from '@testing-library/react';
import {describe, it, vi, expect, beforeEach, afterEach} from 'vitest';

vi.mock('../../src/service/InterestService.js', async (importOriginal) => {
    const original = await importOriginal();

    return {
        ...original,
        default: {
            getOfferForChat: vi.fn(),
        },
    };
});

import useInterestOffer, {anchorKeyFor, LATE_OFFER_CHECK_MILLISECONDS} from '../../src/hooks/useInterestOffer.js';
import interestOfferEvents from '../../src/interests/interestOfferEvents.js';
import interestService from '../../src/service/InterestService.js';
import {AI, USER} from '../../src/chat/message/ChatMessage.jsx';

const HISTORY = [
    {_key: 'u1', type: USER, text: 'Who won the race?'},
    {_key: 'a1', type: AI, timestamp: '2026-12-13T10:00:05Z'},
    {_key: 'u2', type: USER, text: 'I follow every race, Ferrari is my team'},
    {_key: 'a2', type: AI, timestamp: '2026-12-13T10:05:05Z'},
];

const SUMMARY = {id: 'offer-1', label: 'Formula 1', status: 'PENDING', channel: 'CHAT', created: '2026-12-13T10:05:01Z'};

function renderOffer(props) {
    return renderHook((hookProps) => useInterestOffer(hookProps), {initialProps: props});
}

beforeEach(() => {
    vi.clearAllMocks();
    interestService.getOfferForChat.mockResolvedValue(null);
});

afterEach(() => {
    vi.useRealTimers();
});

describe('useInterestOffer', () => {
    it('opening a chat shows its pending offer under the reply it followed', async () => {
        interestService.getOfferForChat.mockResolvedValue(SUMMARY);

        const {result} = renderOffer({chatId: 'chat-1', chatHistory: HISTORY, turnInProgress: false});

        await waitFor(() => expect(result.current.offer).toEqual({id: 'offer-1', label: 'Formula 1'}));
        expect(result.current.anchorKey).toBe('a2');
        expect(interestService.getOfferForChat).toHaveBeenCalledWith('chat-1');
    });

    it('a chat with nothing pending shows nothing', async () => {
        const {result} = renderOffer({chatId: 'chat-1', chatHistory: HISTORY, turnInProgress: false});

        await waitFor(() => expect(interestService.getOfferForChat).toHaveBeenCalled());
        expect(result.current.offer).toBeNull();
    });

    it('an offer from the stream lands under the latest reply of its own chat only', async () => {
        const {result} = renderOffer({chatId: 'chat-1', chatHistory: HISTORY, turnInProgress: true});
        await waitFor(() => expect(interestService.getOfferForChat).toHaveBeenCalled());

        act(() => interestOfferEvents.announce('chat-2', {offerId: 'other', label: 'NBA'}));
        expect(result.current.offer).toBeNull();

        act(() => interestOfferEvents.announce('chat-1', {offerId: 'offer-1', label: 'Formula 1'}));
        expect(result.current.offer).toEqual({id: 'offer-1', label: 'Formula 1'});
        expect(result.current.anchorKey).toBe('a2');
    });

    it('removing the offer clears it and a later announcement does not bring another', async () => {
        const {result} = renderOffer({chatId: 'chat-1', chatHistory: HISTORY, turnInProgress: false});
        await waitFor(() => expect(interestService.getOfferForChat).toHaveBeenCalled());

        act(() => interestOfferEvents.announce('chat-1', {offerId: 'offer-1', label: 'Formula 1'}));
        act(() => result.current.remove());
        act(() => interestOfferEvents.announce('chat-1', {offerId: 'offer-2', label: 'Ferrari'}));

        expect(result.current.offer).toBeNull();
    });

    it('a turn that ended without a frame is checked once more a little later', async () => {
        vi.useFakeTimers({shouldAdvanceTime: true});
        const {result, rerender} = renderOffer({chatId: 'chat-1', chatHistory: HISTORY, turnInProgress: true});
        await waitFor(() => expect(interestService.getOfferForChat).toHaveBeenCalledTimes(1));

        interestService.getOfferForChat.mockResolvedValue(SUMMARY);
        rerender({chatId: 'chat-1', chatHistory: HISTORY, turnInProgress: false});

        expect(interestService.getOfferForChat).toHaveBeenCalledTimes(1);

        await act(async () => {
            vi.advanceTimersByTime(LATE_OFFER_CHECK_MILLISECONDS);
        });

        await waitFor(() => expect(result.current.offer?.id).toBe('offer-1'));
        expect(interestService.getOfferForChat).toHaveBeenCalledTimes(2);
    });

    it('a conversation too short for an offer is not checked after its turn', async () => {
        vi.useFakeTimers({shouldAdvanceTime: true});
        const shortHistory = HISTORY.slice(0, 2);
        const {rerender} = renderOffer({chatId: 'chat-1', chatHistory: shortHistory, turnInProgress: true});
        await waitFor(() => expect(interestService.getOfferForChat).toHaveBeenCalledTimes(1));

        rerender({chatId: 'chat-1', chatHistory: shortHistory, turnInProgress: false});

        await act(async () => {
            vi.advanceTimersByTime(LATE_OFFER_CHECK_MILLISECONDS);
        });

        expect(interestService.getOfferForChat).toHaveBeenCalledTimes(1);
    });

    it('anchors to the first reply at or after the offer, else the latest reply', () => {
        expect(anchorKeyFor(HISTORY, '2026-12-13T10:00:01Z')).toBe('a1');
        expect(anchorKeyFor(HISTORY, '2026-12-13T11:00:00Z')).toBe('a2');
        expect(anchorKeyFor(HISTORY, undefined)).toBe('a2');
    });
});
