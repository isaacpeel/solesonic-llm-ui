import {useCallback} from 'react';
import {appendProgressNotificationText} from '../service/ProgressNotificationService.js';
import {AI, ERROR, SYSTEM, USER} from '../chat/message/ChatMessage.jsx';
import {generateMessageKey} from '../util/keys.js';
import {commandsOfLastUserMessage} from '../util/analyzeRequest.js';
import {applyToolActivity, settledToolCalls} from '../chat/activity/toolActivity.js';

function withTurnTraceId(history, traceId) {
    if (!traceId) {
        return history;
    }

    const turnStart = history.findLastIndex((message) => message.type === USER);

    return history.map((message, index) => index > turnStart && message.type === AI && !message.ephemeral && !message.traceId
        ? {...message, traceId}
        : message);
}

/*
 * A video or 3D model arrives more than once: when it is started (on the turn that asked for it) and again
 * when it ends, by which time other turns may follow. A known one is updated wherever it is; a new one is
 * added to the last assistant turn.
 */
function upsertIntoHistory(setChatHistory, listField, idField, items) {
    if (!Array.isArray(items) || items.length === 0) {
        return;
    }

    setChatHistory((previousHistory) => {
        const byId = new Map(items.map((item) => [item[idField], item]));
        let changed = false;

        const updatedHistory = previousHistory.map((message) => {
            const existingItems = Array.isArray(message[listField]) ? message[listField] : [];

            if (!existingItems.some((existingItem) => byId.has(existingItem[idField]))) {
                return message;
            }

            changed = true;

            const updatedItems = existingItems.map((existingItem) => {
                const update = byId.get(existingItem[idField]);
                byId.delete(existingItem[idField]);

                return update ? {...existingItem, ...update} : existingItem;
            });

            return {...message, [listField]: updatedItems};
        });

        const lastIndex = updatedHistory.length - 1;

        if (byId.size > 0 && lastIndex >= 0 && updatedHistory[lastIndex].type === AI) {
            const lastMessage = updatedHistory[lastIndex];
            const existingItems = Array.isArray(lastMessage[listField]) ? lastMessage[listField] : [];

            updatedHistory[lastIndex] = {...lastMessage, [listField]: [...existingItems, ...byId.values()]};
            changed = true;
        }

        return changed ? updatedHistory : previousHistory;
    });
}

function useChatHistoryMutations({setChatHistory, setChatId, adoptedChatIdRef}) {
    const appendErrorMessage = useCallback((text, details = {}) => {
        if (!text || typeof text !== 'string') {
            return;
        }

        const known = Object.fromEntries(Object.entries(details ?? {})
            .filter(([, value]) => value !== undefined && value !== null));

        setChatHistory((previousHistory) => {
            const lastIndex = previousHistory.length - 1;
            const last = previousHistory[lastIndex];

            if (last?.type === ERROR && last.text === text) {
                const merged = {...last, ...known, analyzable: !!(last.analyzable || known.analyzable)};
                return [...previousHistory.slice(0, lastIndex), merged];
            }

            return [
                ...previousHistory,
                {
                    type: ERROR,
                    text,
                    _key: generateMessageKey('error'),
                    timestamp: new Date().toISOString(),
                    failedCommands: commandsOfLastUserMessage(previousHistory, USER),
                    ...known,
                    analyzable: !!known.analyzable,
                },
            ];
        });
    }, [setChatHistory]);

    const appendToLastAIMessage = useCallback((textToAppend) => {
        setChatHistory((previousHistory) => {
            const lastIndex = previousHistory.length - 1;

            if (lastIndex < 0) {
                return previousHistory;
            }

            const newHistory = [...previousHistory];
            const lastChatMessage = newHistory[lastIndex];

            if (lastChatMessage.type === AI) {
                const joinedMessage = `${lastChatMessage.text}${textToAppend}`;

                newHistory[lastIndex] = {
                    ...lastChatMessage,
                    text: joinedMessage,
                };
            }

            return newHistory;
        });
    }, [setChatHistory]);

    const finalizeLastAIMessage = useCallback((response) => {
        setChatHistory((previousHistory) => {
            const newHistory = [...previousHistory];
            const lastIndex = newHistory.length - 1;

            if (lastIndex >= 0 && newHistory[lastIndex].type === AI) {
                let finalText = response?.message?.message ?? newHistory[lastIndex].text;

                if (typeof finalText === 'string') {
                    finalText = finalText
                        .replace(/\r\n/g, '\n')
                        .replace(/\n{3,}/g, '\n\n');
                }

                /*
                 * The backend emits a progress frame for every image it describes, so a seed
                 * still standing at RUN_FINISHED means no image was read — drop it and flag the
                 * turn rather than show a completed step above an assistant asking for one.
                 */
                const seedWasNeverFulfilled = !!newHistory[lastIndex].hasSeededNotification;

                newHistory[lastIndex] = {
                    ...newHistory[lastIndex],
                    messageId: response?.message?.id ?? newHistory[lastIndex].messageId,
                    text: finalText,
                    responseMetadata: response?.message?.responseMetadata ?? null,
                    responseMetadataCalls: response?.message?.responseMetadataCalls ?? null,
                    toolCalls: settledToolCalls(newHistory[lastIndex].toolCalls, response?.message?.toolCalls),
                    timestamp: response?.message?.timestamp ?? newHistory[lastIndex].timestamp ?? new Date().toISOString(),
                    isStreaming: false,
                    systemGenerated: response?.message?.messageType === SYSTEM,
                    notifications: seedWasNeverFulfilled ? [] : newHistory[lastIndex].notifications,
                    hasSeededNotification: false,
                    visionStepUnconfirmed: seedWasNeverFulfilled,
                };
            }

            return withTurnTraceId(newHistory, response?.message?.traceId);
        });
    }, [setChatHistory]);

    const updateSeededNotificationText = useCallback((notificationMessageText) => {
        setChatHistory((previousHistory) => {
            const lastIndex = previousHistory.length - 1;

            if (lastIndex < 0) {
                return previousHistory;
            }

            const lastMessage = previousHistory[lastIndex];

            if (lastMessage.type !== AI || !lastMessage.hasSeededNotification) {
                return previousHistory;
            }

            const newHistory = [...previousHistory];
            newHistory[lastIndex] = {
                ...lastMessage,
                notifications: [notificationMessageText],
            };

            return newHistory;
        });
    }, [setChatHistory]);

    const attachGeneratedImagesToLastAIMessage = useCallback((generatedImages) => {
        if (!Array.isArray(generatedImages) || generatedImages.length === 0) {
            return;
        }

        setChatHistory((previousHistory) => {
            const lastIndex = previousHistory.length - 1;

            if (lastIndex < 0 || previousHistory[lastIndex].type !== AI) {
                return previousHistory;
            }

            const lastMessage = previousHistory[lastIndex];
            const existingImages = Array.isArray(lastMessage.generatedImages) ? lastMessage.generatedImages : [];
            const knownImageIds = new Set(existingImages.map((existingImage) => existingImage.imageId));
            const newImages = generatedImages.filter((generatedImage) => !knownImageIds.has(generatedImage.imageId));

            if (newImages.length === 0) {
                return previousHistory;
            }

            const newHistory = [...previousHistory];
            newHistory[lastIndex] = {
                ...lastMessage,
                generatedImages: [...existingImages, ...newImages],
            };

            return newHistory;
        });
    }, [setChatHistory]);

    const upsertGeneratedVideos = useCallback((generatedVideos) => {
        upsertIntoHistory(setChatHistory, 'generatedVideos', 'videoId', generatedVideos);
    }, [setChatHistory]);

    const upsertPipelineRuns = useCallback((pipelineRuns) => {
        upsertIntoHistory(setChatHistory, 'pipelineRuns', 'pipelineRunId', pipelineRuns);
    }, [setChatHistory]);

    const upsertActivities = useCallback((activities) => {
        upsertIntoHistory(setChatHistory, 'activities', 'messageId', activities);
    }, [setChatHistory]);

    const upsertGenerated3dModels = useCallback((generated3dModels) => {
        upsertIntoHistory(setChatHistory, 'generated3dModels', 'modelId', generated3dModels);
    }, [setChatHistory]);

    /* In memory only: history never stores it, so a reloaded chat cannot replay a cue. */
    const mergeMetadataIntoLastAIMessage = useCallback((metadata) => {
        if (typeof metadata !== 'object' || metadata === null || Array.isArray(metadata)) {
            return;
        }

        setChatHistory((previousHistory) => {
            const lastIndex = previousHistory.length - 1;

            if (lastIndex < 0 || previousHistory[lastIndex].type !== AI) {
                return previousHistory;
            }

            const lastMessage = previousHistory[lastIndex];
            const newHistory = [...previousHistory];
            newHistory[lastIndex] = {
                ...lastMessage,
                metadata: {...lastMessage.metadata, ...metadata},
            };

            return newHistory;
        });
    }, [setChatHistory]);

    const stopStreamingLastAIMessage = useCallback(() => {
        setChatHistory((previousHistory) => {
            const lastIndex = previousHistory.length - 1;

            if (lastIndex < 0 || previousHistory[lastIndex].type !== AI) {
                return previousHistory;
            }

            const newHistory = [...previousHistory];
            newHistory[lastIndex] = {
                ...newHistory[lastIndex],
                isStreaming: false,
                hasSeededNotification: false,
            };

            return newHistory;
        });
    }, [setChatHistory]);

    const appendSystemMessage = useCallback((text) => {
        if (!text || typeof text !== 'string') {
            return;
        }

        setChatHistory((previousHistory) => [
            ...previousHistory,
            {
                type: SYSTEM,
                text,
                _key: generateMessageKey('system'),
                timestamp: new Date().toISOString(),
            },
        ]);
    }, [setChatHistory]);

    const ensureChatIdFromResponse = useCallback((response) => {
        const resolvedChatId = response?.id ?? response?.chatId;

        if (resolvedChatId) {
            adoptedChatIdRef.current = resolvedChatId;

            setChatId((currentChatId) => {
                if (!currentChatId) {
                    return resolvedChatId;
                }

                return currentChatId;
            });
        }
    }, [setChatId, adoptedChatIdRef]);

    const adoptMessageIdForLastUserMessage = useCallback((messageId) => {
        if (!messageId) {
            return;
        }

        setChatHistory((previousHistory) => {
            for (let messageIndex = previousHistory.length - 1; messageIndex >= 0; messageIndex -= 1) {
                if (previousHistory[messageIndex].type === USER) {
                    const newHistory = [...previousHistory];
                    newHistory[messageIndex] = {...newHistory[messageIndex], messageId};

                    return newHistory;
                }
            }

            return previousHistory;
        });
    }, [setChatHistory]);

    const removeMessage = useCallback((messageId) => {
        if (!messageId) {
            return;
        }

        setChatHistory((previousHistory) => {
            const remainingHistory = previousHistory.filter((message) => message.messageId !== messageId);

            return remainingHistory.length === previousHistory.length ? previousHistory : remainingHistory;
        });
    }, [setChatHistory]);

    const updateAttachmentStatus = useCallback((attachmentUpdate) => {
        const attachmentId = attachmentUpdate?.attachmentId;

        if (!attachmentId) {
            return;
        }

        setChatHistory((previousHistory) => {
            for (let messageIndex = previousHistory.length - 1; messageIndex >= 0; messageIndex -= 1) {
                const candidateMessage = previousHistory[messageIndex];

                if (candidateMessage.type !== USER || !Array.isArray(candidateMessage.attachments)) {
                    continue;
                }

                const attachmentIndex = candidateMessage.attachments.findIndex(
                    (attachment) => attachment.id === attachmentId,
                );

                if (attachmentIndex === -1) {
                    continue;
                }

                const newAttachments = [...candidateMessage.attachments];
                newAttachments[attachmentIndex] = {
                    ...newAttachments[attachmentIndex],
                    ...attachmentUpdate,
                };

                const newHistory = [...previousHistory];
                newHistory[messageIndex] = {...candidateMessage, attachments: newAttachments};

                return newHistory;
            }

            return previousHistory;
        });
    }, [setChatHistory]);

    const recordToolActivityOnLastAIMessage = useCallback((toolActivity) => {
        setChatHistory((previousHistory) => {
            const lastIndex = previousHistory.length - 1;

            if (lastIndex < 0 || previousHistory[lastIndex].type !== AI) {
                return previousHistory;
            }

            const lastMessage = previousHistory[lastIndex];
            const toolCalls = applyToolActivity(lastMessage.toolCalls, toolActivity);

            if (toolCalls === lastMessage.toolCalls) {
                return previousHistory;
            }

            const newHistory = [...previousHistory];
            newHistory[lastIndex] = {...lastMessage, toolCalls};
            return newHistory;
        });
    }, [setChatHistory]);

    const appendNotificationToLastAIMessage = useCallback((notificationMessageText) => {
        if (!notificationMessageText || typeof notificationMessageText !== 'string') {
            return;
        }

        const trimmedNotificationMessageText = notificationMessageText.trim();

        if (!trimmedNotificationMessageText) {
            return;
        }

        setChatHistory((previousHistory) => {
            const newHistory = [...previousHistory];
            const lastMessageIndex = newHistory.length - 1;

            if (lastMessageIndex < 0) {
                return previousHistory;
            }

            const lastMessage = newHistory[lastMessageIndex];

            if (lastMessage.type !== AI) {
                return previousHistory;
            }

            const existingNotifications = Array.isArray(lastMessage.notifications)
                ? lastMessage.notifications
                : [];

            if (lastMessage.hasSeededNotification) {
                newHistory[lastMessageIndex] = {
                    ...lastMessage,
                    notifications: [trimmedNotificationMessageText],
                    hasSeededNotification: false,
                };

                return newHistory;
            }

            newHistory[lastMessageIndex] = {
                ...lastMessage,
                notifications: appendProgressNotificationText(existingNotifications, trimmedNotificationMessageText),
            };

            return newHistory;
        });
    }, [setChatHistory]);

    return {
        appendErrorMessage,
        appendToLastAIMessage,
        finalizeLastAIMessage,
        updateSeededNotificationText,
        attachGeneratedImagesToLastAIMessage,
        upsertGeneratedVideos,
        upsertGenerated3dModels,
        upsertPipelineRuns,
        upsertActivities,
        mergeMetadataIntoLastAIMessage,
        stopStreamingLastAIMessage,
        appendSystemMessage,
        ensureChatIdFromResponse,
        adoptMessageIdForLastUserMessage,
        removeMessage,
        updateAttachmentStatus,
        appendNotificationToLastAIMessage,
        recordToolActivityOnLastAIMessage,
    };
}

export default useChatHistoryMutations;
