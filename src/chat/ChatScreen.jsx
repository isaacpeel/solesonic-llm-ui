import {Fragment, useCallback, useRef, useState, useEffect} from 'react';
import {ArrowDownIcon} from '@heroicons/react/20/solid';
import {toast} from 'react-toastify';
import log from 'loglevel';
import {useSharedData} from "../context/useSharedData.jsx";
import {useKeycloak} from "../providers/KeycloakProvider.jsx";
import {GROUPS} from "../authorizer/roles.js";

import './ChatScreen.css';

import ChatMessage, {USER} from "./message/ChatMessage.jsx";
import ChatHeader from "./header/ChatHeader.jsx";
import {ASSISTANT_NAME, latestModelName, latestResponseKey, latestResponseStats} from "./message/messageIdentity.js";
import ChatInput from "./composer/ChatInput.jsx";
import ElicitationPrompt from "../elicitation/ElicitationPrompt.jsx";
import AttachmentLightbox from "./attachment/AttachmentLightbox.jsx";
import SoundBlockedButton from "./SoundBlockedButton.jsx";
import SpeechBar, {isSpeechBarOpen} from "./SpeechBar.jsx";
import InterestOfferBanner from "../interests/InterestOfferBanner.jsx";
import isEmptyNewConversation from "../interests/isEmptyNewConversation.js";
import NewsUpdateBanner from "../interests/NewsUpdateBanner.jsx";
import InlineInterestOffer from "../interests/InlineInterestOffer.jsx";
import useInterestUpdate from '../hooks/useInterestUpdate.js';
import useInterestOffer from '../hooks/useInterestOffer.js';
import usePushPresence from '../hooks/usePushPresence.js';
import useChatHistory from '../hooks/useChatHistory.js';
import useDeleteMessage from '../hooks/useDeleteMessage.js';
import useChatUrlSync from '../hooks/useChatUrlSync.js';
import {useChatTurn} from '../context/useChatTurn.jsx';
import {useSpeechPreferences} from '../context/useSpeechPreferences.jsx';
import useAutoSpeak from '../hooks/useAutoSpeak.js';
import useElicitation from '../hooks/useElicitation.js';
import useSlashCommands from '../hooks/useSlashCommands.js';
import useSlashCommandSelection from '../hooks/useSlashCommandSelection.js';
import useChatModel from '../hooks/useChatModel.js';
import useAttachmentTray from '../hooks/useAttachmentTray.js';
import useScrollToBottom from '../hooks/useScrollToBottom.js';
import useKeyboardInset from '../hooks/useKeyboardInset.js';
import {isDismissibleElicitation} from '../service/ElicitationService.js';
import slashCommandService from '../service/SlashCommandService.js';
import chatService from '../service/ChatService.js';
import useCommandAvailable from '../hooks/useCommandAvailable.js';
import {JOBS_COMMAND} from '../cards/JobsCard.jsx';
import {NBA_COMMAND} from '../schedule/scheduleGames.js';
import {buildAnalyzeRequest, LOGS_COMMAND} from '../util/analyzeRequest.js';


function ChatScreen() {
    const {chatInputRef, setReloadHistoryTrigger} = useSharedData();

    useEffect(() => {
        const handleCopy = (event) => {
            const selection = window.getSelection();
            if (!selection || selection.isCollapsed) return;

            const range = selection.getRangeAt(0);
            const startNode = range.startContainer;
            const startElement = startNode.nodeType === Node.ELEMENT_NODE ? startNode : startNode.parentElement;
            if (!startElement?.closest('.message-text')) return;

            const cleanText = selection.toString().replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
            event.clipboardData.setData('text/plain', cleanText);
            event.preventDefault();
        };

        document.addEventListener('copy', handleCopy);
        return () => document.removeEventListener('copy', handleCopy);
    }, []);
    const chatSwitchResetRef = useRef(null);

    /*
     * Called before useChatHistory so its effect runs first: on a bookmarked `/chat/{id}` the
     * url is adopted into shared state on the same commit that hydration then reads.
     */
    const {clearOpenChat} = useChatUrlSync();

    /*
     * The id in the url names nothing the server will serve. Leaving the user on a permanently
     * empty transcript would be the worst outcome, so the chat is dropped and the url replaced —
     * replaced rather than pushed, so Back cannot walk straight into the same dead id.
     */
    const handleChatNotFound = useCallback(() => {
        clearOpenChat();
        toast.error('That conversation no longer exists.');
    }, [clearOpenChat]);

    const chatTurn = useChatTurn();
    const [hydratedChat, setHydratedChat] = useState({chatId: null, name: null});

    const handleHydrated = useCallback((hydratedChatId, chatDetails) => {
        setHydratedChat({chatId: hydratedChatId, name: chatDetails?.name ?? null});
        chatTurn.attachIfInFlight(hydratedChatId, chatDetails);
    }, [chatTurn]);

    const {chatId, chatHistory, setChatHistory, appendErrorMessage, removeMessage} = useChatHistory({
        onChatIdChangedExternally: () => {
            chatSwitchResetRef.current?.();
        },
        onChatNotFound: handleChatNotFound,
        onHydrated: handleHydrated,
    });
    const messageDeletion = useDeleteMessage({chatId, removeMessage});
    const {hasGroup} = useKeycloak();
    const showTraceLink = hasGroup(GROUPS.IZZY_BOT_ADMIN);
    const [isCaptionRowOpen, setIsCaptionRowOpen] = useState(false);
    const [lightboxAttachment, setLightboxAttachment] = useState(null);
    const lightboxInvokerRef = useRef(null);

    const attachmentTray = useAttachmentTray({chatId});
    const interestUpdate = useInterestUpdate(chatId);
    const chatModel = useChatModel({chatId, onChatNotFound: handleChatNotFound});

    /*
     * State is hoisted here, so the single lightbox instance cannot know which thumbnail
     * opened it. Capture the invoking element on the way in and restore focus on close.
     */
    const openLightbox = useCallback((attachment) => {
        lightboxInvokerRef.current = document.activeElement;
        setLightboxAttachment(attachment);
    }, []);

    const closeLightbox = useCallback(() => {
        setLightboxAttachment(null);
        lightboxInvokerRef.current?.focus?.();
        lightboxInvokerRef.current = null;
    }, []);

    const {
        turnInProgress: loading,
        inputValue,
        setInputValue,
        handleInputChange,
        handleStreamChunk,
        attachmentNotice,
        recoveryFailed,
        retryRecovery,
        streamActive,
        stopChat,
        queuedMessage,
        unqueueMessage,
        activeElicitation,
        setActiveElicitation,
        elicitationValues,
        setElicitationValues,
        elicitationSubmitting,
        setElicitationSubmitting,
        getSelectedCommandRef,
        getMessageTextRef,
        soundPlayer,
        speechPlayer,
        recovering,
    } = chatTurn;

    const {attachSoundSurface} = soundPlayer;

    const interestOffer = useInterestOffer({chatId, chatHistory, turnInProgress: loading});
    usePushPresence(chatId);

    const logsAvailable = useCommandAvailable(slashCommandService.fetchCommands, LOGS_COMMAND);
    const analyzeError = useCallback(
        (errorMessage) => chatTurn.sendCommandTurn(LOGS_COMMAND, buildAnalyzeRequest(errorMessage)),
        [chatTurn],
    );

    const nbaAvailable = useCommandAvailable(slashCommandService.fetchCommands, NBA_COMMAND);
    const previewGame = useCallback((request) => chatTurn.sendCommandTurn(NBA_COMMAND, request), [chatTurn]);

    const jobsAvailable = useCommandAvailable(slashCommandService.fetchCommands, JOBS_COMMAND);
    const replyToJob = useCallback((reply) => chatTurn.sendCommandTurn(JOBS_COMMAND, reply), [chatTurn]);

    useEffect(attachSoundSurface, [attachSoundSurface]);

    const {autoSpeak} = useSpeechPreferences();
    const {stop: stopSpeech, toggle: toggleSpeech} = speechPlayer;

    useAutoSpeak({messages: chatHistory, enabled: autoSpeak, recovering: recovering || recoveryFailed, turnInProgress: loading, player: speechPlayer});
    useEffect(() => stopSpeech, [stopSpeech]);

    const handleToggleSpeech = useCallback((message) => toggleSpeech(message._key, message.text), [toggleSpeech]);

    /* Runs first, inside the send gesture, so Safari will still allow the cue that lands later. */
    const prepareSoundForTurn = () => {
        soundPlayer.dismissBlockedSound();
        soundPlayer.unlockSoundPlayer();
        speechPlayer.dismissBlocked();
        speechPlayer.unlock();
    };

    const composerRef = useRef(null);
    const {scrollContainerRef, isScrolledAwayFromBottom, scrollToBottom} = useScrollToBottom(chatHistory, composerRef);
    const keyboardInset = useKeyboardInset();

    const {commandCandidates} = useSlashCommands({inputValue});

    const {selectedIndex, selectedCommand, isPinned, handleArrowDown, handleArrowUp, handleCommandSelect, handleDismiss, handlePinToggle} = useSlashCommandSelection({
        commandCandidates,
        setInputValue,
        onSettingCommandSelect: chatModel.openPicker,
    });

    getSelectedCommandRef.current = () => selectedCommand?.command || null;
    getMessageTextRef.current = () => inputValue.trim();
    chatSwitchResetRef.current = handleDismiss;

    const {handleElicitationChange, handleElicitationSubmit, dismissElicitation} = useElicitation({
        chatHistory,
        setChatHistory,
        handleStreamChunk,
        activeElicitation,
        setActiveElicitation,
        elicitationValues,
        setElicitationValues,
        elicitationSubmitting,
        setElicitationSubmitting,
        appendErrorMessage,
    });

    const handleSubmit = () => {
        prepareSoundForTurn();

        return submitTurn();
    };

    const submitTurn = () => chatTurn.handleSubmit({
        attachmentTray,
        pendingModel: chatModel.pendingModel,
        rejectPendingModel: chatModel.rejectPendingModel,
        clearModelNotice: chatModel.clearModelNotice,
        dismissElicitation,
    });

    const handlePromptSubmit = (overrideFields) => {
        prepareSoundForTurn();

        return handleElicitationSubmit(overrideFields);
    };

    const firstUserText = chatHistory.find((entry) => entry.type === USER && entry.text?.trim())?.text.trim();
    const chatTitle = (hydratedChat.chatId === chatId && hydratedChat.name)
        || (firstUserText && firstUserText.length > 60 ? `${firstUserText.slice(0, 59)}…` : firstUserText)
        || 'New chat';
    const storedChatName = hydratedChat.chatId === chatId ? hydratedChat.name : null;

    const handleRenameChat = async (name) => {
        const renamingChatId = chatId;
        const previousName = storedChatName;

        setHydratedChat({chatId: renamingChatId, name});

        try {
            const renamedChat = await chatService.renameChat(renamingChatId, name);
            setHydratedChat(current => current.chatId === renamingChatId ? {chatId: renamingChatId, name: renamedChat?.name ?? name} : current);
            setReloadHistoryTrigger(trigger => trigger + 1);
        } catch (caughtError) {
            log.error('[ChatScreen] Rename failed', renamingChatId, caughtError);
            setHydratedChat(current => current.chatId === renamingChatId ? {chatId: renamingChatId, name: previousName} : current);
            toast.error(caughtError?.status === 400
                ? 'That name could not be saved. Names must be 1–255 characters.'
                : 'Could not rename the conversation. Please try again.');
        }
    };

    const modelFallback = latestModelName(chatHistory);
    const responseStats = latestResponseStats(chatHistory);
    const latestResponseEntryKey = latestResponseKey(chatHistory);
    const emptyConversation = isEmptyNewConversation(chatId, chatHistory);

    const trayStateClassName = attachmentTray.trayEntries.length > 0
        ? (isCaptionRowOpen ? ' chat-app--caption-open' : ' chat-app--tray-open')
        : '';
    const speechStateClassName = isSpeechBarOpen(speechPlayer) ? ' chat-app--speech-open' : '';

    return (
        <div className={`chat-app${trayStateClassName}${speechStateClassName}`} style={{'--keyboard-inset': `${keyboardInset}px`}}>
            <div className="chat-content" ref={scrollContainerRef}>
                <ChatHeader
                    title={chatTitle}
                    rename={chatId ? {
                        initialValue: storedChatName ?? '',
                        placeholder: firstUserText ?? 'Conversation name',
                        onRename: handleRenameChat,
                    } : undefined}
                />

                <NewsUpdateBanner update={interestUpdate}/>


                {chatHistory.map((entry) => (
                    <Fragment key={entry._key}>
                        <ChatMessage
                            message={entry}
                            modelLabel={chatModel.labelFor}
                            isLatestResponse={entry._key === latestResponseEntryKey}
                            onExpandImage={openLightbox}
                            onAnalyzeError={logsAvailable ? analyzeError : undefined}
                            analyzeBusy={loading}
                            onDelete={messageDeletion.requestDelete}
                            deleteBusy={loading}
                            deleteConfirmation={entry.messageId && entry.messageId === messageDeletion.messageToDelete?.messageId ? {
                                deleting: messageDeletion.deleting,
                                onCancel: messageDeletion.cancelDelete,
                                onConfirm: messageDeletion.confirmDelete,
                            } : undefined}
                            showTraceLink={showTraceLink}
                            speaking={speechPlayer.activeKey === entry._key}
                            onToggleSpeech={handleToggleSpeech}
                            onPreviewGame={nbaAvailable ? previewGame : undefined}
                            onJobReply={jobsAvailable ? replyToJob : undefined}
                            previewBusy={loading}
                        />
                        {interestOffer.offer && interestOffer.anchorKey === entry._key && (
                            <InlineInterestOffer
                                key={interestOffer.offer.id}
                                offer={interestOffer.offer}
                                onRemove={interestOffer.remove}
                            />
                        )}
                    </Fragment>
                ))}

                <InterestOfferBanner showing={emptyConversation}/>

                {attachmentNotice && (
                    <div className="chat-attachment-notice" role="status">{attachmentNotice}</div>
                )}

                {chatModel.modelNotice && (
                    <div className="chat-attachment-notice chat-model-notice" role="status">{chatModel.modelNotice}</div>
                )}

                {recoveryFailed && (
                    <div className="chat-recovery-notice" role="status">
                        <span>Lost connection while the assistant was replying.</span>
                        <button type="button" className="chat-recovery-notice-retry" onClick={retryRecovery}>
                            Reload
                        </button>
                    </div>
                )}

                <SoundBlockedButton
                    blockedSound={soundPlayer.blockedSound}
                    onPlay={soundPlayer.playBlockedSound}
                />

                <SoundBlockedButton
                    blockedSound={speechPlayer.blocked}
                    label="Play reply"
                    onPlay={speechPlayer.resume}
                />

                {lightboxAttachment && (
                    <AttachmentLightbox
                        attachment={lightboxAttachment}
                        onClose={closeLightbox}
                    />
                )}

                {activeElicitation && (
                    <ElicitationPrompt
                        elicitation={activeElicitation}
                        values={elicitationValues}
                        onChange={handleElicitationChange}
                        onSubmit={handlePromptSubmit}
                        submitting={elicitationSubmitting}
                    />
                )}

                <ChatInput
                    loading={loading}
                    promptOpen={isDismissibleElicitation(activeElicitation)}
                    streamActive={streamActive}
                    onStopChat={stopChat}
                    canQueue
                    queuedMessage={queuedMessage}
                    onUnqueue={unqueueMessage}
                    inputValue={inputValue}
                    handleInputChange={handleInputChange}
                    handleSubmit={handleSubmit}
                    chatInputRef={chatInputRef}
                    commandCandidates={commandCandidates}
                    selectedIndex={selectedIndex}
                    selectedCommand={selectedCommand}
                    isPinned={isPinned}
                    onTogglePin={handlePinToggle}
                    onCommandSelect={handleCommandSelect}
                    onArrowUp={handleArrowUp}
                    onArrowDown={handleArrowDown}
                    onDismiss={handleDismiss}
                    onDeselect={handleDismiss}
                    trayEntries={attachmentTray.trayEntries}
                    addFiles={attachmentTray.addFiles}
                    removeEntry={attachmentTray.removeEntry}
                    retryEntry={attachmentTray.retryEntry}
                    setEntryCaption={attachmentTray.setEntryCaption}
                    trayError={attachmentTray.trayError}
                    onCaptionOpenChange={setIsCaptionRowOpen}
                    composerContainerRef={composerRef}
                    modelPicker={chatModel}
                    modelFallbackLabel={modelFallback}
                    responseStats={responseStats}
                    busyLabel={`${ASSISTANT_NAME} is responding`}
                />
            </div>

            {/*
              * Sits outside the scroll container so it stays pinned above the composer while
              * the transcript scrolls underneath it.
              */}
            <SpeechBar player={speechPlayer}/>

            {isScrolledAwayFromBottom && (
                <button
                    type="button"
                    className="chat-scroll-to-bottom"
                    onClick={scrollToBottom}
                    aria-label="Scroll to latest message"
                    title="Scroll to latest message"
                >
                    <ArrowDownIcon/>
                </button>
            )}
        </div>
    );
}

export default ChatScreen;
