import PropTypes from "prop-types";
import {useMemo} from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkBreaks from "remark-breaks";
import {ExclamationTriangleIcon, TrashIcon} from "@heroicons/react/20/solid";
import {buildStreamingMarkdownDisplay} from "../../util/streamingMarkdown.js";
import {speechSegments} from "../../util/speechText.js";
import {renderLatexArrows} from "../../util/latexArrows.js";
import {traceUrlFor} from "../../util/traceLink.js";
import MessageGeneratedImages from "./MessageGeneratedImages.jsx";
import MessageGeneratedVideos from "./MessageGeneratedVideos.jsx";
import MessageGenerated3dModels from "./MessageGenerated3dModels.jsx";
import MessagePipelineRuns from "./MessagePipelineRuns.jsx";
import MessageActivities from "./MessageActivities.jsx";
import MessageFooter from "./MessageFooter.jsx";
import useSwipeReveal from "../../hooks/useSwipeReveal.js";
import CodeBlockCopyButton from "./CodeBlockCopyButton.jsx";
import {USER, AI, SYSTEM, ERROR} from "./ChatMessage.jsx";
import "./ChatMessage.css";
import "./MessageSwipe.css";

const STREAMING_REFUSAL = "Wait for the response to finish.";

const CITATION_TEXT_PATTERN = /^\[\d+]$/;

const plainText = (children) => {
    if (typeof children === "string" || typeof children === "number") {
        return String(children);
    }

    if (Array.isArray(children)) {
        return children.every((child) => typeof child === "string" || typeof child === "number")
            ? children.join("")
            : null;
    }

    return null;
};

const isCitationText = (children) => CITATION_TEXT_PATTERN.test(plainText(children) ?? "");

const joinClassNames = (...classNames) => classNames.filter(Boolean).join(" ");

const SHELL_BLOCK_PATTERN = /language-(?:bash|sh|shell|zsh|console)\b/;

const codeChildText = (children) => {
    if (Array.isArray(children)) {
        return children.map(codeChildText).join("");
    }
    if (typeof children === "string" || typeof children === "number") {
        return String(children);
    }
    if (children?.props) {
        return codeChildText(children.props.children);
    }
    return "";
};

const codeChildLanguage = (children) => {
    if (Array.isArray(children)) {
        return children.map(codeChildLanguage).find(Boolean) ?? null;
    }
    return typeof children?.props?.className === "string" ? children.props.className : null;
};

const isShellBlock = (children) => SHELL_BLOCK_PATTERN.test(codeChildLanguage(children) ?? "");

function ChatCard({message, children, footer, onExpandImage, onDelete, deleteBusy = false, deleteConfirmation, showResponseMetadata = true, showTraceLink = false, speaking = false, onToggleSpeech, onPreviewGame, onJobReply, previewBusy = false}) {
    const remarkPlugins = useMemo(() => [remarkGfm, remarkBreaks], []);

    const components = useMemo(() => ({
        a: ({node, className: linkClassName, children: linkChildren, ...props}) => (
            <a
                {...props}
                className={isCitationText(linkChildren) ? joinClassNames(linkClassName, "citation-link") : linkClassName}
                target="_blank"
                rel="noopener noreferrer"
            >
                {linkChildren}
            </a>
        ),
        pre: ({node, children: blockChildren, ...props}) => {
            const isShell = isShellBlock(blockChildren);
            const codeText = codeChildText(blockChildren);
            return (
                <div className="code-block" {...props}>
                    {isShell && <CodeBlockCopyButton text={codeText}/>}
                    {blockChildren}
                </div>
            );
        },
        code: ({node, className: codeClassName, children: codeChildren, ...props}) => (
            <code className={codeClassName} {...props}>{codeChildren}</code>
        ),
        table: ({node, ...props}) => (
            <div className="table-scroll-wrapper">
                <table {...props} />
            </div>
        ),
        thead: ({node, ...props}) => <thead {...props} />,
        tbody: ({node, ...props}) => <tbody {...props} />,
        tr: ({node, ...props}) => <tr {...props} />,
        th: ({node, ...props}) => <th {...props} />,
        td: ({node, ...props}) => <td {...props} />,
    }), []);

    const typeColors = useMemo(() => ({
        [SYSTEM]: {bgColor: '#3b4d61', textColor: '#ffffff'},
        [ERROR]: {bgColor: '#4a2323', textColor: '#ffd9d9'},
    }), []);

    const isElicitation = !!message.elicitationResponse;
    const isError = message.type === ERROR || !!message.isError;
    const isStreaming = !!message.isStreaming;
    const isAIMessage = message.type === AI;
    const notificationLog = Array.isArray(message.notifications) ? message.notifications : [];
    const toolCallList = Array.isArray(message.toolCalls) ? message.toolCalls : [];
    const isAIorSystem = isAIMessage || message.type === SYSTEM;

    const generatedImageList = Array.isArray(message.generatedImages) ? message.generatedImages : [];
    const generatedImageFooter = isAIMessage && generatedImageList.length > 0 ? (
        <MessageGeneratedImages images={generatedImageList} onExpand={onExpandImage} messageId={message.messageId}/>
    ) : null;

    const generatedVideoList = Array.isArray(message.generatedVideos) ? message.generatedVideos : [];
    const generatedVideoFooter = isAIMessage && generatedVideoList.length > 0 ? (
        <MessageGeneratedVideos videos={generatedVideoList}/>
    ) : null;

    const generated3dModelList = Array.isArray(message.generated3dModels) ? message.generated3dModels : [];
    const generated3dModelFooter = isAIMessage && generated3dModelList.length > 0 ? (
        <MessageGenerated3dModels models={generated3dModelList}/>
    ) : null;

    const pipelineRunList = Array.isArray(message.pipelineRuns) ? message.pipelineRuns : [];
    const pipelineRunCards = isAIMessage && pipelineRunList.length > 0 ? (
        <MessagePipelineRuns pipelineRuns={pipelineRunList}/>
    ) : null;

    const activityList = isAIMessage && Array.isArray(message.activities) ? message.activities : [];

    const containerType = isElicitation ? SYSTEM : message.type;
    const cardClassName = isElicitation ? `${containerType} elicitation-resolved` : containerType;
    const isInfo = containerType === SYSTEM;
    const colors = containerType === USER || containerType === AI ? null : typeColors[containerType] || typeColors[SYSTEM];

    const text = isElicitation ? '' : message.text;
    const hasText = text && text.trim() !== '';
    const showPlaceholder = isAIorSystem && !hasText && notificationLog.length === 0 && toolCallList.length === 0 && !pipelineRunCards && activityList.length === 0 && !isElicitation;
    const isSettledMessage = !isElicitation && !isStreaming && !message.ephemeral;
    const hasReplyFooter = isAIMessage && isSettledMessage && hasText;
    const mayBeSpoken = !!onToggleSpeech && hasReplyFooter && !isError && !message.systemGenerated;
    const isSpeakable = useMemo(
        () => mayBeSpoken && speechSegments(text, {isFinal: true}).length > 0,
        [mayBeSpoken, text],
    );
    const isDeletable = !!onDelete && !!message.messageId && isSettledMessage && !isError
        && !message.systemGenerated && (isAIMessage || message.type === USER);
    const deleteOpen = isDeletable && !!deleteConfirmation;
    const deleting = !!deleteConfirmation?.deleting;
    const canDelete = isDeletable && !deleteBusy;
    const {surfaceRef, swipeHandlers} = useSwipeReveal({
        enabled: deleteOpen ? !deleting : canDelete,
        open: deleteOpen,
        onOpen: () => onDelete(message),
        onClose: () => deleteConfirmation.onCancel(),
    });
    const handleDeleteButton = () => {
        if (deleteOpen) {
            deleteConfirmation.onCancel();
            return;
        }

        onDelete(message);
    };
    const handleDeleteKeyDown = (event) => {
        if (event.key === 'Escape' && deleteOpen && !deleting) {
            event.stopPropagation();
            deleteConfirmation.onCancel();
        }
    };
    const isTraceable = showTraceLink && isSettledMessage && !message.systemGenerated
        && (isAIMessage || message.type === ERROR);
    const traceUrl = isTraceable ? traceUrlFor(message) : null;
    const showMessageFooter = hasReplyFooter || isDeletable || !!traceUrl;

    const displayText = useMemo(() => {
        if (!hasText) {
            return null;
        }
        const rawText = renderLatexArrows(text.trimEnd());
        const isFinal = !isStreaming;
        return buildStreamingMarkdownDisplay(rawText, {isFinal});
    }, [text, isStreaming, hasText]);

    const cardRole = isError ? 'alert' : isInfo ? 'status' : undefined;
    const ariaLabel = isError ? 'Error message' : isInfo ? 'Information message' : undefined;

    const errorHeader = isError ? (
        <div className="message-error-header">
            <ExclamationTriangleIcon className="message-error-icon" aria-hidden="true"/>
            <span>Error</span>
        </div>
    ) : null;

    const card = (
        <div
            className={`message ${cardClassName}`}
            style={colors ? {backgroundColor: colors.bgColor, color: colors.textColor} : undefined}
            role={cardRole}
            aria-label={ariaLabel}
        >
            <div className="message-text">
                {errorHeader}
                {children}
                {pipelineRunCards}
                <MessageActivities activities={activityList} onPreviewGame={onPreviewGame} onJobReply={onJobReply} previewBusy={previewBusy}/>
                {displayText && (
                    <div className="markdown-body">
                        <ReactMarkdown remarkPlugins={remarkPlugins} components={components}>
                            {displayText}
                        </ReactMarkdown>
                    </div>
                )}
                {!displayText && showPlaceholder && (
                    <div className="message-thinking" role="status">
                        <span className="message-thinking-spinner" aria-hidden="true"/>
                        <span>Thinking</span>
                    </div>
                )}
                {generatedImageFooter}
                {generatedVideoFooter}
                {generated3dModelFooter}
                {footer}
            </div>
        </div>
    );

    if (!showMessageFooter) {
        return card;
    }

    return (
        <div
            className={joinClassNames("message-with-actions", isDeletable && "message-with-actions--swipeable")}
            onKeyDown={handleDeleteKeyDown}
            {...swipeHandlers}
        >
            <div className={joinClassNames("message-swipe", deleteOpen && "message-swipe--open")} ref={surfaceRef}>
                {isDeletable && (
                    <div className="message-swipe-track">
                        <button
                            type="button"
                            className="message-swipe-delete"
                            aria-label="Permanently delete message"
                            title={deleteBusy ? STREAMING_REFUSAL : "Permanently delete message"}
                            aria-hidden={!deleteOpen}
                            tabIndex={deleteOpen ? 0 : -1}
                            disabled={!deleteOpen || deleting || deleteBusy}
                            onClick={() => deleteConfirmation.onConfirm()}
                        >
                            <TrashIcon/>
                        </button>
                    </div>
                )}
                {card}
            </div>
            <MessageFooter
                message={message}
                showResponseMetadata={showResponseMetadata && hasReplyFooter}
                showCopy={hasReplyFooter}
                traceUrl={traceUrl}
                onDelete={canDelete || deleteOpen ? handleDeleteButton : undefined}
                deleteOpen={deleteOpen}
                speaking={speaking}
                onToggleSpeech={isSpeakable ? onToggleSpeech : undefined}
            />
        </div>
    );
}

ChatCard.propTypes = {
    message: PropTypes.object.isRequired,
    children: PropTypes.node,
    footer: PropTypes.node,
    onExpandImage: PropTypes.func,
    onDelete: PropTypes.func,
    deleteBusy: PropTypes.bool,
    deleteConfirmation: PropTypes.shape({
        deleting: PropTypes.bool,
        onCancel: PropTypes.func.isRequired,
        onConfirm: PropTypes.func.isRequired,
    }),
    showResponseMetadata: PropTypes.bool,
    showTraceLink: PropTypes.bool,
    speaking: PropTypes.bool,
    onToggleSpeech: PropTypes.func,
    onPreviewGame: PropTypes.func,
    onJobReply: PropTypes.func,
    previewBusy: PropTypes.bool,
};

export default ChatCard;
