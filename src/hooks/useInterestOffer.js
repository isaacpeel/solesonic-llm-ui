import {useCallback, useEffect, useRef, useState} from 'react';
import log from 'loglevel';

import interestService from '../service/InterestService.js';
import interestOfferEvents from '../interests/interestOfferEvents.js';
import {AI, USER} from '../chat/message/ChatMessage.jsx';

export const LATE_OFFER_CHECK_MILLISECONDS = 10 * 1000;
const MIN_USER_MESSAGES = 2;

const lastAssistantKey = (chatHistory) => {
    for (let index = chatHistory.length - 1; index >= 0; index -= 1) {
        if (chatHistory[index]?.type === AI) {
            return chatHistory[index]._key;
        }
    }

    return null;
};

export const anchorKeyFor = (chatHistory, created) => {
    const createdAt = Date.parse(created ?? '');

    if (!Number.isNaN(createdAt)) {
        const answered = chatHistory.find((entry) => entry?.type === AI && Date.parse(entry.timestamp ?? '') >= createdAt);

        if (answered) {
            return answered._key;
        }
    }

    return lastAssistantKey(chatHistory);
};

const userMessageCount = (chatHistory) => chatHistory.filter((entry) => entry?.type === USER).length;

function useInterestOffer({chatId, chatHistory, turnInProgress}) {
    const [state, setState] = useState({chatId: null, offer: null, anchorKey: null});

    const chatIdRef = useRef(chatId);
    const chatHistoryRef = useRef(chatHistory);
    const knownRef = useRef(false);
    const wasInProgressRef = useRef(turnInProgress);

    useEffect(() => {
        chatIdRef.current = chatId;
        chatHistoryRef.current = chatHistory;
    }, [chatId, chatHistory]);

    const show = useCallback((forChatId, offer, anchorKey) => {
        if (forChatId !== chatIdRef.current) {
            return;
        }

        knownRef.current = true;
        setState({chatId: forChatId, offer, anchorKey});
    }, []);

    const fetchOffer = useCallback(async (forChatId) => {
        if (!forChatId || knownRef.current) {
            return;
        }

        try {
            const summary = await interestService.getOfferForChat(forChatId);

            if (summary?.id && summary.status === 'PENDING' && !knownRef.current) {
                show(forChatId, {id: summary.id, label: summary.label}, anchorKeyFor(chatHistoryRef.current, summary.created));
            }
        } catch (caughtError) {
            log.warn('[useInterestOffer] Could not check for an interest offer', caughtError);
        }
    }, [show]);

    useEffect(() => {
        knownRef.current = false;

        if (chatId) {
            void fetchOffer(chatId);
        }
    }, [chatId, fetchOffer]);

    useEffect(() => interestOfferEvents.subscribe((eventChatId, offer) => {
        if (!knownRef.current) {
            show(eventChatId, offer, lastAssistantKey(chatHistoryRef.current));
        }
    }), [show]);

    useEffect(() => {
        const turnEnded = wasInProgressRef.current && !turnInProgress;
        wasInProgressRef.current = turnInProgress;

        if (!turnEnded || !chatId || knownRef.current || userMessageCount(chatHistoryRef.current) < MIN_USER_MESSAGES) {
            return undefined;
        }

        const timer = setTimeout(() => void fetchOffer(chatId), LATE_OFFER_CHECK_MILLISECONDS);

        return () => clearTimeout(timer);
    }, [turnInProgress, chatId, fetchOffer]);

    const remove = useCallback(() => {
        setState((current) => ({...current, offer: null, anchorKey: null}));
    }, []);

    const current = state.chatId === chatId ? state : {offer: null, anchorKey: null};
    const anchorPresent = current.anchorKey && chatHistory.some((entry) => entry?._key === current.anchorKey);

    return {
        offer: current.offer,
        anchorKey: current.offer ? (anchorPresent ? current.anchorKey : lastAssistantKey(chatHistory)) : null,
        remove,
    };
}

export default useInterestOffer;
