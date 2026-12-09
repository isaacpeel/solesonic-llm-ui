import {useEffect, useMemo, useRef, useState} from "react";
import {useMatch, useNavigate} from "react-router";
import {useVirtualizer} from "@tanstack/react-virtual";
import {ChevronRightIcon} from "@heroicons/react/24/solid";
import {MdDragIndicator} from "react-icons/md";
import {toast} from "react-toastify";
import log from "loglevel";

import "./ChatHistory.css";
import ChatRowMenu, {CHAT_HISTORY_PORTAL_ATTRIBUTE} from "./ChatRowMenu.jsx";
import ChatDropActionMenu from "./ChatDropActionMenu.jsx";
import ChatGroupDialogs from "./ChatGroupDialogs.jsx";
import ChatGroupSection, {isChatGroupRow} from "./ChatGroupSection.jsx";
import ChatNameInput from "./ChatNameInput.jsx";
import ChatHistorySearchInput from "./ChatHistorySearchInput.jsx";
import ChatSearchResultLabel from "./ChatSearchResultLabel.jsx";
import DeleteChatDialog from "./DeleteChatDialog.jsx";
import ShareChatDialog from "../../sharedsessions/ShareChatDialog.jsx";
import LeaveSharedChatDialog from "../../sharedsessions/LeaveSharedChatDialog.jsx";
import SharedChatMarkers from "../../sharedsessions/SharedChatMarkers.jsx";
import {isSharedChat, isSharedChatOwner} from "../../util/sharedChats.js";
import authService from "../../service/AuthService.js";
import {useSharedData} from "../../context/useSharedData.jsx";
import usePagedChatHistory from "../../hooks/usePagedChatHistory.js";
import useDebouncedValue from "../../hooks/useDebouncedValue.js";
import {normalizeSearchQuery, SEARCH_DEBOUNCE_MILLISECONDS} from "../../util/chatHistorySearch.js";
import useChatGroupSections from "../../hooks/useChatGroupSections.js";
import chatService from "../../service/ChatService.js";
import {groupChatsByDay, partitionGroupedChats} from "../../util/chatHistoryGrouping.js";
import {
    CHAT_GROUPS_SECTION_ROW,
    CHAT_HISTORY_HEADER_ROW,
    chatFromRow,
    chatHistoryRowFullLabel,
    chatHistoryRowLabel,
    estimateChatHistoryRowSize,
    flattenChatGroupsToRows,
    flattenSearchResultsToRows,
} from "../../util/chatHistoryRows.js";
import {
    DROP_AFTER,
    DROP_BEFORE,
    DROP_ONTO,
    NEW_GROUP_DROP_ATTRIBUTE,
} from "../../util/chatHistoryDrag.js";
import useChatHistoryDrag from "../../hooks/useChatHistoryDrag.js";
import {PUSH_NAVIGATED_EVENT} from "../../push/usePushNavigation.js";
import useResizableDrawerWidth from "../../hooks/useResizableDrawerWidth.js";

/* Rows kept mounted above and below the window, so a fast flick does not expose blank space. */
const OVERSCAN_ROWS = 4;

/* Starts the next fetch while the tail is still below the fold, so scrolling stays smooth. */
const LOAD_MORE_ROW_THRESHOLD = 5;

/*
 * Seeds the virtualizer before the first ResizeObserver callback. `.drawer` is a fixed 250px column
 * spanning the viewport, so this is the real geometry rather than a placeholder — without it the
 * first paint windows against a zero-height box and mounts a single row.
 */
const INITIAL_SCROLL_RECT = {width: 250, height: 600};

/* Rendered as the disabled item's title, so the user learns why rather than just being blocked. */
const STREAMING_DELETE_REASON = "Wait for the response to finish.";
const STREAMING_SHARE_REASON = STREAMING_DELETE_REASON;

/*
 * Ceiling on the top-up below. A user whose entire history is filed under groups would otherwise
 * walk every page of it the moment the drawer opens.
 */
const MAXIMUM_CONSECUTIVE_EMPTY_PAGES = 10;

const DRAG_HANDLE_HINT = "Drag onto a group, or out of the drawer";

const GROUPED_DRAG_HANDLE_HINT = "Drag to reorder, or use the arrow keys";

function ChatHistory({userId: userIdProp, drawerOpen, setDrawerOpen}) {
    const [resolvedUserId, setResolvedUserId] = useState(null);
    const userId = userIdProp ?? resolvedUserId;

    useEffect(() => {
        if (userIdProp) {
            return undefined;
        }

        let cancelled = false;

        authService.getUserId()
            .then((viewerUserId) => {
                if (!cancelled) {
                    setResolvedUserId(viewerUserId ?? null);
                }
            })
            .catch((caughtError) => log.error("[ChatHistory] Could not read the signed-in user", caughtError));

        return () => {
            cancelled = true;
        };
    }, [userIdProp]);

    const {
        reloadHistoryTrigger,
        chatId: openChatId,
        setChatId,
        setChatHistory,
        streamingChatId,
        setReloadHistoryTrigger,
    } = useSharedData();
    const navigate = useNavigate();
    const openSharedSessionId = useMatch("/shared-sessions/:sessionId")?.params.sessionId ?? null;

    const drawerRef = useRef(null);
    const scrollContainerRef = useRef(null);

    const [searchText, setSearchText] = useState("");
    const debouncedSearchText = useDebouncedValue(searchText, SEARCH_DEBOUNCE_MILLISECONDS);

    /* Clearing skips the debounce, so the normal listing comes back the moment the field empties. */
    const liveSearchQuery = normalizeSearchQuery(searchText);
    const searchQuery = liveSearchQuery === null ? null : normalizeSearchQuery(debouncedSearchText);
    const searching = searchQuery !== null;

    const {
        chats,
        loading,
        error,
        hasMore,
        totalElements,
        loadMore,
        retry,
        replaceChat,
        removeChat,
        upsertChat,
    } = usePagedChatHistory({
        active: drawerOpen,
        reloadTrigger: reloadHistoryTrigger,
        userId,
        query: searchQuery,
    });

    /*
     * Leaving the transcript of a deleted conversation on screen is the worst outcome available:
     * the next message would PUT to a chat id the server no longer has. Same sequence, in the same
     * order, as Header#handleNewChat.
     */
    const closeDeletedTranscripts = (deletedChatIds) => {
        if (!openChatId || !deletedChatIds.includes(openChatId)) {
            return;
        }

        setChatHistory([]);
        setChatId(null);
        navigate("/");
    };

    const chatGroups = useChatGroupSections({
        active: drawerOpen,
        replaceChat,
        upsertChat,
        removeChat,
        onChatsDeleted: closeDeletedTranscripts,
        onReloadHistory: () => setReloadHistoryTrigger(trigger => trigger + 1),
    });

    /*
     * The row being renamed is tracked here rather than in the row: rows are virtualized, so the
     * one being edited can be unmounted by a scroll and would take its state with it. `attempt`
     * remounts the editor when it is re-opened on the same chat after a rejected name, so the
     * seeded text is the one the user actually tried.
     */
    const [renamingChatId, setRenamingChatId] = useState(null);
    const [renameSeed, setRenameSeed] = useState({value: "", attempt: 0});

    /*
     * The same pair for a group section header. A group is renamed in place, the way a conversation
     * is — the drawer has one idiom for renaming, not a row editor here and a dialog there.
     */
    const [renamingChatGroupId, setRenamingChatGroupId] = useState(null);
    const [groupRenameSeed, setGroupRenameSeed] = useState({value: "", attempt: 0});

    /*
     * null when closed; carries the row so the dialog can name the conversation and so the drawer
     * knows which group's cached page the row also has to come out of.
     */
    const [deleteRequest, setDeleteRequest] = useState(null);
    const [shareRequest, setShareRequest] = useState(null);
    const [leaveRequest, setLeaveRequest] = useState(null);

    /* null when closed; `{chat, point}` for a conversation released clear of the drawer. */
    const [dropActionRequest, setDropActionRequest] = useState(null);

    const [emptyPageAttempts, setEmptyPageAttempts] = useState(0);

    /*
     * The day buckets the user has closed, held the other way round from a conversation group's
     * expanded set: a group starts collapsed because expanding it is what fetches its page, while a
     * day bucket holds conversations that are already here and is open until it is closed. Keyed by
     * day rather than by index, so a page landing above a closed section leaves it closed. Not
     * persisted, for the same reason a group's state is not.
     */
    const [collapsedDayKeys, setCollapsedDayKeys] = useState(() => new Set());

    const [groupsExpanded, setGroupsExpanded] = useState(false);

    const resizer = useResizableDrawerWidth();
    const consumeResizeRelease = resizer.consumeResizeRelease;

    /*
     * Memoized on the accumulated pages rather than recomputed per render: grouping sorts every
     * bucket and then the buckets themselves, and the drawer re-renders on every parent state
     * change, not just when a page lands.
     */
    const {ungrouped} = useMemo(() => partitionGroupedChats(chats), [chats]);

    /*
     * The ungrouped list is a timeline and nothing else — day-bucketed, newest first, with no
     * hand-made arrangement laid over it. A conversation's place here is its date, so there is
     * nothing for a drag to rearrange; ordering belongs to groups, where the server has a column
     * for it and the rendered list can express a position. `sortOrder` is deliberately not read.
     */
    const dayGroups = useMemo(
        () => groupChatsByDay(searching ? chats : ungrouped),
        [searching, chats, ungrouped],
    );

    const daySections = useMemo(
        () => dayGroups.map((dayGroup) => ({
            ...dayGroup,
            // Every day bucket is open until the user closes it, regardless of position.
            expanded: !collapsedDayKeys.has(dayGroup.key),
        })),
        [dayGroups, collapsedDayKeys],
    );

    const chatGroupSections = chatGroups.chatGroupSections;
    const reloadChatGroupsRef = useRef(null);
    reloadChatGroupsRef.current = chatGroups.reloadGroupsAndLoadedChats;

    useEffect(() => {
        const handlePushNavigated = (event) => {
            const url = event.detail?.url;

            if (typeof url !== "string" || !url.startsWith("/chat/")) {
                return;
            }

            setReloadHistoryTrigger(trigger => trigger + 1);
            reloadChatGroupsRef.current?.();
        };

        window.addEventListener(PUSH_NAVIGATED_EVENT, handlePushNavigated);

        return () => {
            window.removeEventListener(PUSH_NAVIGATED_EVENT, handlePushNavigated);
        };
    }, [setReloadHistoryTrigger]);

    const rows = useMemo(
        () => (searching
            ? flattenSearchResultsToRows(daySections)
            : flattenChatGroupsToRows([...chatGroupSections, ...daySections], {groupsCollapsible: true, groupsExpanded})),
        [searching, chatGroupSections, daySections, groupsExpanded],
    );

    const ungroupedChatCount = ungrouped.length;

    const rowVirtualizer = useVirtualizer({
        count: rows.length,
        getScrollElement: () => scrollContainerRef.current,
        estimateSize: (index) => estimateChatHistoryRowSize(rows[index]),
        /* Keyed by chat id, so measurements survive a page append shifting every index. */
        getItemKey: (index) => rows[index]?.key ?? index,
        overscan: OVERSCAN_ROWS,
        initialRect: INITIAL_SCROLL_RECT,
    });

    const virtualRows = rowVirtualizer.getVirtualItems();

    /* Close on a click outside the drawer. Subscribed only while open, so the rest of the app is
     * not paying for a document-level listener the drawer cannot act on. */
    useEffect(() => {
        if (!drawerOpen) {
            return;
        }

        function handleClickOutside(event) {
            /*
             * A row's action menu is portalled to document.body, so it is outside drawerRef even
             * though it belongs to the drawer. Without this, clicking a menu item would close the
             * drawer on mouseup and the click would never reach the item.
             */
            if (event.target?.closest?.(`[${CHAT_HISTORY_PORTAL_ATTRIBUTE}]`)) {
                return;
            }

            if (consumeResizeRelease()) {
                return;
            }

            if (drawerRef.current && !drawerRef.current.contains(event.target)) {
                setDrawerOpen(false);
            }
        }

        document.addEventListener("mouseup", handleClickOutside);
        return () => {
            document.removeEventListener("mouseup", handleClickOutside);
        };
    }, [drawerOpen, setDrawerOpen, consumeResizeRelease]);

    /*
     * Infinite scroll: the virtualizer already knows how close the window is to the end of the
     * list, so nearing the last row pulls the next page. Re-running as rows arrive means a page
     * too short to fill the drawer immediately asks for the following one. Repeat calls are
     * harmless — `usePagedChatHistory` drops them while a request is in flight.
     */
    useEffect(() => {
        if (!drawerOpen || !hasMore) {
            return;
        }

        const lastVirtualRow = virtualRows[virtualRows.length - 1];

        if (lastVirtualRow && lastVirtualRow.index >= rows.length - LOAD_MORE_ROW_THRESHOLD) {
            loadMore();
        }
    }, [drawerOpen, hasMore, loadMore, rows.length, virtualRows]);

    /* Paging restarts with the drawer, and so does the top-up budget below. */
    useEffect(() => {
        setEmptyPageAttempts(0);
    }, [drawerOpen, reloadHistoryTrigger]);

    /*
     * Top-up for the ungrouped list.
     *
     * The server's page counters count grouped conversations too, so a page of twenty can contribute
     * nothing at all to this list once `partitionGroupedChats` has had it. The scroll sentinel above
     * only fires from rows near the end of the window, so a page that adds no rows would leave paging
     * stalled with `hasMore` still true. This asks for the next one until the list actually grows or
     * the server reports the last page.
     *
     * The counter is state rather than a ref on purpose: landing on another empty page has to re-run
     * this effect, and a ref would not.
     */
    useEffect(() => {
        /* Search pages count only the rows they return, so there is nothing to top up. */
        if (!drawerOpen || !hasMore || loading || searching) {
            return;
        }

        if (ungroupedChatCount > 0) {
            if (emptyPageAttempts !== 0) {
                setEmptyPageAttempts(0);
            }

            return;
        }

        if (emptyPageAttempts >= MAXIMUM_CONSECUTIVE_EMPTY_PAGES) {
            return;
        }

        setEmptyPageAttempts(attempts => attempts + 1);
        loadMore();
    }, [drawerOpen, hasMore, loading, searching, ungroupedChatCount, emptyPageAttempts, loadMore]);

    const toggleDaySection = (dayKey) => {
        setCollapsedDayKeys(previousKeys => {
            const nextKeys = new Set([...previousKeys]);

            if (nextKeys.has(dayKey)) {
                nextKeys.delete(dayKey);
            } else {
                nextKeys.add(dayKey);
            }

            return nextKeys;
        });
    };

    /* A group being created has to be visible once it lands, so the Groups section opens for it. */
    const requestCreateGroup = (chat) => {
        setGroupsExpanded(true);
        chatGroups.requestCreateGroup(chat);
    };

    const handleChatClick = (chatId, chat) => {
        /* A row being renamed is an editor, not a link — clicking its padding must not navigate. */
        if (chatId === renamingChatId) {
            return;
        }

        if (isSharedChat(chat)) {
            setChatHistory([]);
            setChatId(null);
            setDrawerOpen(false);
            navigate(`/shared-sessions/${encodeURIComponent(chat.sharedSessionId)}`);
            return;
        }

        setChatId(chatId);
        setDrawerOpen(false);

        /*
         * The drawer is in the header, so a chat can be picked from any route. Without the
         * navigate the id changes behind a page that cannot render it, and the input ref is
         * null whenever ChatScreen is not mounted.
         *
         * Navigating to the conversation's own url rather than the index route keeps the two
         * agreeing in a single commit, so useChatUrlSync has nothing left to reconcile. The chat input is
         * left alone: only the user focuses it.
         */
        navigate(`/chat/${chatId}`);
    };

    /*
     * Seeded with the stored name only. The first-message label is a display convenience, not a
     * name — pre-filling the field with it would turn "give this chat a name" into "edit this
     * message", and committing unchanged would save a name the user never wrote.
     */
    const handleRenameStart = (chat) => {
        setRenameSeed(previousSeed => ({value: chat?.name ?? "", attempt: previousSeed.attempt + 1}));
        setRenamingChatId(chat.id);
    };

    const handleRenameCancel = () => {
        setRenamingChatId(null);
    };

    /*
     * A rename has to land on both copies of the conversation. A row inside a group section came
     * from that group's own endpoint and may never have been on a page the ungrouped list holds, so
     * `replaceChat` alone would leave the label the user just edited unchanged.
     */
    const applyRenamedChat = (chat, chatGroupId) => {
        replaceChat(chat);

        if (chatGroupId) {
            chatGroups.replaceGroupChat(chatGroupId, chat);
        }
    };

    const handleRenameCommit = async (row, name) => {
        const trimmedName = name.trim();
        const chatId = row.chatId;
        const chatGroupId = row.chatGroupId ?? null;

        /* The row carries the conversation itself, which is the only copy of one inside a group. */
        const existingChat = row.chat;

        /* Cleared and committed means "never mind", and the server would reject a blank name anyway. */
        if (trimmedName === "" || trimmedName === (existingChat?.name ?? "")) {
            setRenamingChatId(null);
            return;
        }

        /* Optimistic: the row label changing is the confirmation, so it must not wait on the round trip. */
        applyRenamedChat({...existingChat, name: trimmedName}, chatGroupId);
        setRenamingChatId(null);

        try {
            const renamedChat = await chatService.renameChat(chatId, trimmedName);
            applyRenamedChat(renamedChat, chatGroupId);
        } catch (caughtError) {
            log.error('[ChatHistory] Rename failed', chatId, caughtError);
            applyRenamedChat(existingChat, chatGroupId);

            if (caughtError.status === 404) {
                removeChat(chatId);

                if (chatGroupId) {
                    chatGroups.removeGroupChat(chatGroupId, chatId);
                }

                toast.error('That conversation no longer exists.');
                return;
            }

            if (caughtError.status === 400) {
                toast.error('That name could not be saved. Names must be 1–255 characters.');
                setRenameSeed(previousSeed => ({value: trimmedName, attempt: previousSeed.attempt + 1}));
                setRenamingChatId(chatId);
                return;
            }

            toast.error('Could not rename the conversation. Please try again.');
        }
    };

    /*
     * Seeded with the group's stored name, which for a group is the whole of its label — unlike a
     * conversation there is no first-message stand-in to be careful about.
     */
    const handleGroupRenameStart = (row) => {
        setGroupRenameSeed(previousSeed => ({value: row.fullLabel, attempt: previousSeed.attempt + 1}));
        setRenamingChatGroupId(row.chatGroupId);
    };

    const handleGroupRenameCancel = () => {
        setRenamingChatGroupId(null);
    };

    /*
     * The request and the optimistic redraw live in `useChatGroupSections`, which owns the group
     * list; the editor is this drawer's. A name the server refused reopens it on what was typed,
     * the same way a rejected conversation name does.
     */
    const handleGroupRenameCommit = async (row, name) => {
        const chatGroupId = row.chatGroupId;

        setRenamingChatGroupId(null);

        const settled = await chatGroups.handleRenameGroup(chatGroupId, name);

        if (!settled) {
            setGroupRenameSeed(previousSeed => ({value: name.trim(), attempt: previousSeed.attempt + 1}));
            setRenamingChatGroupId(chatGroupId);
        }
    };

    /*
     * The whole gesture, from the press on a grip to the release. Two of its targets are not rows:
     * the `+ New group` button, and everything outside the drawer — which offers to delete the
     * conversation or to build a group around it.
     */
    const {
        draggedChat,
        draggedChatGroupId,
        dropTarget,
        newGroupDropActive,
        outsideDropActive,
        dragHandleProps,
        groupDragHandleProps,
    } = useChatHistoryDrag({
        rows,
        scrollContainerRef,
        drawerRef,
        placedChatsFor: chatGroups.placedChatsFor,
        orderedGroups: chatGroups.orderedGroups,
        onDrop: (chat, destination) => {
            void chatGroups.handleChatDrop(chat, destination);
        },
        onGroupDrop: (chatGroupId, position) => {
            void chatGroups.handleGroupDrop(chatGroupId, position);
        },
        onNewGroup: (chat) => requestCreateGroup(chat),
        onDropOutside: (chat, point) => setDropActionRequest({chat, point}),
    });

    /*
     * A group travels as a whole section, so its conversations are lifted with its header rather
     * than left looking anchored while the thing they belong to moves.
     */
    const isRowDragging = (row) => {
        if (draggedChat) {
            return draggedChat.id === row.chatId;
        }

        return !!draggedChatGroupId && row.chatGroupId === draggedChatGroupId;
    };

    /*
     * The row is dropped from both lists: a conversation rendered inside a group came from that
     * group's own endpoint and may never have been on a page the ungrouped list holds.
     *
     * Reached on a 404 as well as on a 204 — a repeated delete answers 404, and the conversation
     * being absent is the outcome the user asked for either way.
     */
    const handleChatDeleted = (deletedChatId) => {
        const chatGroupId = deleteRequest?.chatGroupId ?? null;

        removeChat(deletedChatId);

        if (chatGroupId) {
            chatGroups.removeGroupChat(chatGroupId, deletedChatId);
        }

        setDeleteRequest(null);
        toast('Conversation deleted');

        closeDeletedTranscripts([deletedChatId]);
    };

    /*
     * The one item in this menu that is disabled rather than omitted. Everything else that does not
     * apply is simply absent, but a conversation that is mid-turn is one the user has every reason
     * to expect they can delete — they need the reason, not a missing row.
     */
    const buildDeleteAction = (row) => {
        const streaming = !!streamingChatId && row.chatId === streamingChatId;

        return {
            key: "delete",
            label: "Delete",
            destructive: true,
            separatorBefore: true,
            disabled: streaming,
            disabledReason: STREAMING_DELETE_REASON,
            onSelect: () => setDeleteRequest({
                chatId: row.chatId,
                chatGroupId: row.chatGroupId ?? null,
                label: row.fullLabel,
            }),
        };
    };

    /*
     * Three items, and no arranging among them. Filing, unfiling and ordering are all drag gestures
     * now — an action that duplicates a gesture is a second place for the two to disagree.
     */
    const buildShareAction = (row) => ({
        key: "share",
        label: "Share…",
        disabled: !!streamingChatId && row.chatId === streamingChatId,
        disabledReason: STREAMING_SHARE_REASON,
        onSelect: () => setShareRequest({chatId: row.chatId, chatName: row.chat?.name ?? ""}),
    });

    const handleSharedChatLeft = () => {
        const request = leaveRequest;

        removeChat(request.chatId);

        if (request.chatGroupId) {
            chatGroups.removeGroupChat(request.chatGroupId, request.chatId);
        }

        setLeaveRequest(null);
        toast(request.owner ? "Sharing ended" : "You left the chat");

        if (openSharedSessionId === request.sharedSessionId) {
            navigate("/");
        }
    };

    const buildSharedRowActions = (row) => {
        if (!userId) {
            return [];
        }

        const owner = isSharedChatOwner(row.chat, userId);

        const leaveAction = {
            key: "leave",
            label: owner ? "End sharing" : "Leave chat",
            onSelect: () => setLeaveRequest({
                chatId: row.chatId,
                chatGroupId: row.chatGroupId ?? null,
                sharedSessionId: row.chat.sharedSessionId,
                label: row.fullLabel,
                owner,
            }),
        };

        if (!owner) {
            return [leaveAction];
        }

        return [
            {
                key: "rename",
                label: "Rename",
                onSelect: () => handleRenameStart(row.chat),
            },
            leaveAction,
        ];
    };

    const renderRowMenu = (row) => {
        const actions = buildRowActions(row);

        return actions.length > 0 ? <ChatRowMenu label={row.fullLabel} actions={actions}/> : null;
    };

    const buildRowActions = (row) => isSharedChat(row.chat) ? buildSharedRowActions(row) : ([
        {
            key: "rename",
            label: "Rename",
            onSelect: () => handleRenameStart(row.chat),
        },
        buildShareAction(row),
        buildDeleteAction(row),
    ]);

    /*
     * Every row type shares one absolutely-positioned wrapper, so nothing here may wrap onto a
     * second line or change height on hover — the virtualizer placed every row below it against the
     * height this one measured. The drag handle and the drop indicators are sized and painted with
     * that in mind: the handle is shorter than the row's line box, and an indicator is a pseudo
     * element rather than a border.
     */
    const renderRow = (row) => {
        if (row.type === CHAT_GROUPS_SECTION_ROW) {
            return (
                <button
                    type="button"
                    className="date-header chat-groups-section-header"
                    aria-expanded={row.expanded}
                    onClick={() => setGroupsExpanded(expanded => !expanded)}
                >
                    <ChevronRightIcon
                        aria-hidden="true"
                        className={row.expanded
                            ? "date-header-chevron date-header-chevron-expanded"
                            : "date-header-chevron"}
                    />

                    <span className="date-header-label">{row.label}</span>
                    <span className="chat-groups-section-count">{row.count}</span>
                </button>
            );
        }

        if (row.type === CHAT_HISTORY_HEADER_ROW) {
            return (
                <button
                    type="button"
                    className="date-header"
                    aria-expanded={row.expanded}
                    onClick={() => toggleDaySection(row.dayKey)}
                >
                    <ChevronRightIcon
                        aria-hidden="true"
                        className={row.expanded
                            ? "date-header-chevron date-header-chevron-expanded"
                            : "date-header-chevron"}
                    />

                    <span className="date-header-label">{row.label}</span>
                </button>
            );
        }

        if (isChatGroupRow(row)) {
            return (
                <ChatGroupSection
                    row={row}
                    onToggle={chatGroups.toggleChatGroup}
                    onLoadMore={chatGroups.loadMoreGroupChats}
                    onRenameGroup={handleGroupRenameStart}
                    onDeleteGroup={chatGroups.requestDeleteGroup}
                    renaming={row.chatGroupId === renamingChatGroupId}
                    renameSeed={groupRenameSeed}
                    onRenameCommit={handleGroupRenameCommit}
                    onRenameCancel={handleGroupRenameCancel}
                    dragHandleProps={groupDragHandleProps}
                    onDragHandleKeyDown={chatGroups.handleGroupDragHandleKeyDown}
                />
            );
        }

        if (row.searchResult) {
            return (
                <div
                    className={chatItemClassName("chat-item chat-item-search-result", row, openSharedSessionId)}
                    aria-current={isOpenSharedRow(row, openSharedSessionId) ? "true" : undefined}
                    title={row.fullLabel}
                    onClick={() => handleChatClick(row.chatId, row.chat)}
                >
                    {row.chatId === renamingChatId ? (
                        <ChatNameInput
                            key={`${row.chatId}:${renameSeed.attempt}`}
                            className="chat-item-rename"
                            label="Conversation name"
                            initialValue={renameSeed.value}
                            placeholder={chatHistoryRowLabel({...row.chat, name: null})}
                            onCommit={(name) => handleRenameCommit(row, name)}
                            onCancel={handleRenameCancel}
                        />
                    ) : (
                        <>
                            <ChatSearchResultLabel label={row.label} match={row.match} query={searchQuery}/>
                            {isSharedChat(row.chat) && <SharedChatMarkers participants={row.chat.participants}/>}
                            {renderRowMenu(row)}
                        </>
                    )}
                </div>
            );
        }

        return (
            <div
                className={chatItemClassName(row.chatGroupId ? "chat-item chat-item-in-group" : "chat-item", row, openSharedSessionId)}
                aria-current={isOpenSharedRow(row, openSharedSessionId) ? "true" : undefined}
                title={row.fullLabel}
                onClick={() => handleChatClick(row.chatId, row.chat)}
            >
                {row.chatId === renamingChatId ? (
                    <ChatNameInput
                        key={`${row.chatId}:${renameSeed.attempt}`}
                        className="chat-item-rename"
                        label="Conversation name"
                        initialValue={renameSeed.value}
                        placeholder={chatHistoryRowLabel({...row.chat, name: null})}
                        onCommit={(name) => handleRenameCommit(row, name)}
                        onCancel={handleRenameCancel}
                    />
                ) : (
                    <>
                        {(!isSharedChat(row.chat) || isSharedChatOwner(row.chat, userId)) && (
                        <button
                            type="button"
                            className="chat-history-drag-handle"
                            /* Outside a group the grip files and unfiles; it does not reorder. */
                            aria-label={row.chatGroupId
                                ? `Reorder ${row.fullLabel}`
                                : `Move ${row.fullLabel}`}
                            title={row.chatGroupId ? GROUPED_DRAG_HANDLE_HINT : DRAG_HANDLE_HINT}
                            /* `.chat-item` opens the chat; grabbing its handle must not. */
                            onClick={(event) => event.stopPropagation()}
                            onKeyDown={(event) => chatGroups.handleDragHandleKeyDown(event, row)}
                            {...dragHandleProps(chatFromRow(row))}
                        >
                            <MdDragIndicator aria-hidden="true"/>
                        </button>
                        )}

                        <span className="chat-item-label">{row.fullLabel}</span>
                        {isSharedChat(row.chat) && <SharedChatMarkers participants={row.chat.participants}/>}
                        {renderRowMenu(row)}
                    </>
                )}
            </div>
        );
    };

    return (
        <div ref={drawerRef} className="chat-drawer-container bg-primary">
            {/* Dimmed while the pointer is outside during a drag, so leaving the drawer reads as a
              * deliberate destination rather than the drag silently going nowhere. */}
            <div className={outsideDropActive ? "chat-drawer mt-7! chat-drawer-releasing" : "chat-drawer mt-7!"}>
                <h2>Chat History</h2>

                <ChatHistorySearchInput
                    value={searchText}
                    onChange={setSearchText}
                    onClear={() => setSearchText("")}
                />

                {/* Pinned under the title and outside the scroll box: anything that scrolls above
                  * the virtualizer's rows offsets every one of them. Also the target for a
                  * conversation dragged onto it, which creates the group around it. */}
                {!searching && (
                    <button
                        type="button"
                        className={newGroupDropActive
                            ? "chat-history-new-group chat-history-new-group-drop-active"
                            : "chat-history-new-group"}
                        onClick={() => requestCreateGroup()}
                        {...{[NEW_GROUP_DROP_ATTRIBUTE]: "true"}}
                    >
                        + New group
                    </button>
                )}

                <div className="chat-history-scroll" ref={scrollContainerRef}>
                    <div
                        className="chat-history-spacer"
                        style={{height: `${rowVirtualizer.getTotalSize()}px`}}
                    >
                        {virtualRows.map((virtualRow) => {
                            const row = rows[virtualRow.index];

                            if (!row) {
                                return null;
                            }

                            return (
                                <div
                                    key={virtualRow.key}
                                    /* measureElement reads this to know which row it measured. */
                                    data-index={virtualRow.index}
                                    ref={rowVirtualizer.measureElement}
                                    className={rowClassName(row, {
                                        dragging: isRowDragging(row),
                                        dropEdge: dropTarget?.rowKey === row.key ? dropTarget.edge : null,
                                    })}
                                    style={{transform: `translateY(${virtualRow.start}px)`}}
                                >
                                    {renderRow(row)}
                                </div>
                            );
                        })}
                    </div>

                    {/* In the scroll box, not the footer: an empty list stands in for the rows
                      * under the title rather than sitting pinned to the drawer's foot. It can
                      * never coexist with a scrollbar, so it cannot disturb one. */}
                    {!loading && !error && (rows.length === 0 || (searching && totalElements === 0)) && (
                        <div className="chat-history-status">
                            {searching ? "No matching chats." : "No chats yet."}
                        </div>
                    )}
                </div>

                {/*
                  * Paging feedback overlaid on the foot of the scroll box. It takes no layout
                  * height, so the list runs to the bottom of the drawer and the scroll viewport
                  * never changes size as statuses toggle — and the retry button is always
                  * reachable without scrolling to the end of the list.
                  */}
                <div className="chat-history-status-area">
                    {loading && (
                        <div className="chat-history-status">{searching ? "Searching…" : "Loading…"}</div>
                    )}

                    {!loading && error && (
                        <div className="chat-history-status chat-history-error">
                            <span>Could not load chat history.</span>
                            <button type="button" className="chat-history-retry" onClick={retry}>
                                Retry
                            </button>
                        </div>
                    )}
                </div>

                {/*
                  * None of its actions act on their own: filing goes through the same handler the
                  * drag does, and Delete goes through DeleteChatDialog, which is what refuses to
                  * delete a conversation that is mid-turn.
                  */}
                {dropActionRequest && (
                    <ChatDropActionMenu
                        label={chatHistoryRowFullLabel(dropActionRequest.chat)}
                        point={dropActionRequest.point}
                        groups={chatGroups.groups}
                        currentChatGroupId={dropActionRequest.chat.chatGroupId ?? null}
                        onNewGroup={() => {
                            requestCreateGroup(dropActionRequest.chat);
                            setDropActionRequest(null);
                        }}
                        onMoveToGroup={(chatGroupId) => {
                            const chat = dropActionRequest.chat;

                            setDropActionRequest(null);
                            void chatGroups.handleMoveToGroup(chat, chatGroupId);
                        }}
                        onDelete={isSharedChat(dropActionRequest.chat) ? undefined : () => {
                            setDeleteRequest({
                                chatId: dropActionRequest.chat.id,
                                chatGroupId: dropActionRequest.chat.chatGroupId ?? null,
                                label: chatHistoryRowFullLabel(dropActionRequest.chat),
                            });
                            setDropActionRequest(null);
                        }}
                        onDismiss={() => setDropActionRequest(null)}
                    />
                )}

                <ChatGroupDialogs {...chatGroups.dialogProps} streamingChatId={streamingChatId}/>

                {shareRequest && (
                    <ShareChatDialog
                        sourceChatId={shareRequest.chatId}
                        chatName={shareRequest.chatName}
                        onCancel={() => setShareRequest(null)}
                        onShared={() => {
                            setShareRequest(null);
                            setDrawerOpen(false);
                        }}
                    />
                )}

                {leaveRequest && (
                    <LeaveSharedChatDialog
                        sharedSessionId={leaveRequest.sharedSessionId}
                        label={leaveRequest.label}
                        owner={leaveRequest.owner}
                        onCancel={() => setLeaveRequest(null)}
                        onLeft={handleSharedChatLeft}
                    />
                )}

                {deleteRequest && (
                    <DeleteChatDialog
                        chatId={deleteRequest.chatId}
                        label={deleteRequest.label}
                        streaming={!!streamingChatId && deleteRequest.chatId === streamingChatId}
                        onCancel={() => setDeleteRequest(null)}
                        onDeleted={handleChatDeleted}
                    />
                )}
            </div>

            <div
                className={resizer.resizing ? "chat-drawer-resize-handle chat-drawer-resize-handle-active" : "chat-drawer-resize-handle"}
                role="separator"
                aria-orientation="vertical"
                aria-label="Resize chat history"
                aria-valuenow={resizer.width}
                aria-valuemin={resizer.minimumWidth}
                aria-valuemax={resizer.maximumWidth}
                tabIndex={0}
                {...resizer.handleProps}
            />
        </div>
    );
}

function isOpenSharedRow(row, openSharedSessionId) {
    return !!openSharedSessionId && isSharedChat(row.chat) && row.chat.sharedSessionId === openSharedSessionId;
}

function chatItemClassName(baseClassName, row, openSharedSessionId) {
    return isOpenSharedRow(row, openSharedSessionId) ? `${baseClassName} chat-item-active` : baseClassName;
}

function rowClassName(row, {dragging, dropEdge} = {}) {
    const classNames = ["chat-history-row"];

    if (row.type === CHAT_HISTORY_HEADER_ROW || row.type === CHAT_GROUPS_SECTION_ROW) {
        classNames.push("chat-history-header-row");

        if (row.type === CHAT_GROUPS_SECTION_ROW) {
            classNames.push("chat-groups-section-row");
        }

        if (!row.firstInList) {
            classNames.push("chat-history-header-row-spaced");
        }
    }

    if (dragging) {
        classNames.push("chat-history-row-dragging");
    }

    if (dropEdge === DROP_BEFORE) {
        classNames.push("chat-history-row-drop-before");
    } else if (dropEdge === DROP_AFTER) {
        classNames.push("chat-history-row-drop-after");
    } else if (dropEdge === DROP_ONTO) {
        classNames.push("chat-history-row-drop-onto");
    }

    return classNames.join(" ");
}

export default ChatHistory;
