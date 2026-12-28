import {useEffect, useRef} from 'react';
import {AI, ERROR, USER} from '../chat/message/ChatMessage.jsx';

/*
 * Feeds the speech player from the message list the viewer sees. Only a reply first seen while
 * it was streaming is spoken, so history never is.
 */
function useAutoSpeak({messages, enabled, recovering = false, turnInProgress, player}) {
    const {feed, rekey, drop} = player;
    const previousMessagesRef = useRef([]);
    const arrivedLiveRef = useRef(new Map());

    useEffect(() => {
        const previousMessages = previousMessagesRef.current;
        const arrivedLive = arrivedLiveRef.current;
        previousMessagesRef.current = messages;

        const currentKeys = new Set(messages.map((message) => message._key));

        previousMessages
            .filter((message) => message.type === AI && !currentKeys.has(message._key))
            .forEach((message) => {
                const {successor, willReplay} = findSuccessor(message, previousMessages, messages);

                if (successor) {
                    rekey(message._key, successor._key);
                    arrivedLive.set(successor._key, arrivedLive.get(message._key));
                } else if (!willReplay) {
                    drop(message._key);
                }
            });

        const lastReply = messages.findLast((message) => message.type === AI);

        messages.forEach((message) => {
            const key = message._key;

            if (!arrivedLive.has(key)) {
                arrivedLive.set(key, message.type === AI && !!message.isStreaming);
            }

            if (!arrivedLive.get(key)) {
                return;
            }

            if (!isSpokenReply(message)) {
                drop(key);
                return;
            }

            const isFinal = message !== lastReply || (!recovering && (!message.isStreaming || !turnInProgress));

            if (enabled) {
                feed(key, message.text ?? '', isFinal);
            } else if (isFinal) {
                arrivedLive.set(key, false);
            }
        });
    }, [messages, enabled, recovering, turnInProgress, feed, rekey, drop]);
}

function isSpokenReply(message) {
    return message.type === AI && !message.ephemeral && !message.systemGenerated && !message.isError;
}

/*
 * Reloading history gives a reply its server id as key. It is the same reply only if it answers
 * the same user message. A reply lost mid-stream beside its user message is about to be replayed.
 */
function findSuccessor(message, previousMessages, messages) {
    const previousIndex = previousMessages.indexOf(message);
    const previousKeys = new Set(previousMessages.map((previousMessage) => previousMessage._key));
    const sameMessage = message.messageId
        && messages.find((candidate) => candidate.type === AI && candidate.messageId === message.messageId);

    if (sameMessage) {
        return {successor: sameMessage};
    }

    const questionIndex = previousMessages.findLastIndex((candidate, index) => index < previousIndex && candidate.type === USER);
    const question = previousMessages[questionIndex];

    if (!question) {
        return {successor: null};
    }

    const nextQuestionIndex = question.messageId
        ? messages.findIndex((candidate) => candidate.type === USER && candidate.messageId === question.messageId)
        : messages.findLastIndex((candidate) => candidate.type === USER && candidate.text === question.text);

    if (nextQuestionIndex < 0) {
        return {successor: null};
    }

    const replyNumber = previousMessages.slice(questionIndex, previousIndex).filter((candidate) => candidate.type === AI).length;
    const laterMessages = messages.slice(nextQuestionIndex + 1);
    const followingQuestionIndex = laterMessages.findIndex((candidate) => candidate.type === USER);
    const replies = (followingQuestionIndex < 0 ? laterMessages : laterMessages.slice(0, followingQuestionIndex))
        .filter((candidate) => candidate.type === AI);
    const successor = replies[replyNumber] ?? replies.at(-1) ?? null;

    if (successor && !previousKeys.has(successor._key)) {
        return {successor};
    }

    const hasFailed = laterMessages.some((candidate) => candidate.type === ERROR);

    return {successor: null, willReplay: !!message.isStreaming && !hasFailed};
}

export default useAutoSpeak;
