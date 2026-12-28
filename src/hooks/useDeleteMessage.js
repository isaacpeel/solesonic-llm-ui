import {useCallback, useEffect, useState} from 'react';
import {toast} from 'react-toastify';
import log from 'loglevel';
import chatService from '../service/ChatService.js';

const DELETE_FAILED_ERROR = 'Could not delete the message. Please try again.';
const SYSTEM_MESSAGE_ERROR = "System messages can't be deleted.";

function useDeleteMessage({chatId, removeMessage}) {
    const [request, setRequest] = useState(null);
    const openRequest = request?.chatId === chatId ? request : null;

    useEffect(() => () => setRequest(null), [chatId]);

    const requestDelete = useCallback((message) => {
        setRequest({chatId, message, deleting: false});
    }, [chatId]);

    const cancelDelete = useCallback(() => setRequest(null), []);

    const confirmDelete = async () => {
        if (!openRequest || openRequest.deleting) {
            return;
        }

        const {message} = openRequest;
        const runningRequest = {...openRequest, deleting: true};
        setRequest(runningRequest);

        try {
            await chatService.deleteChatMessage(chatId, message.messageId);
            removeMessage(message.messageId);
            toast.success('Message deleted');
        } catch (caughtError) {
            if (caughtError?.status === 404) {
                removeMessage(message.messageId);
            } else {
                log.error('[useDeleteMessage] Delete failed', chatId, message.messageId, caughtError);
                toast.error(caughtError?.status === 409 ? SYSTEM_MESSAGE_ERROR : DELETE_FAILED_ERROR);
            }
        } finally {
            setRequest((current) => current === runningRequest ? null : current);
        }
    };

    return {
        messageToDelete: openRequest?.message ?? null,
        deleting: openRequest?.deleting ?? false,
        requestDelete,
        cancelDelete,
        confirmDelete,
    };
}

export default useDeleteMessage;
