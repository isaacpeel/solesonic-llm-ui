import {useCallback, useEffect, useState} from "react";
import {toast} from "react-toastify";
import log from "loglevel";

import scheduledActionService from "../../service/ScheduledActionService.js";
import ScheduledActionCard from "./ScheduledActionCard.jsx";
import DeleteScheduledActionDialog from "./DeleteScheduledActionDialog.jsx";
import "./ScheduledActionSettings.css";

const ScheduledActionSettings = () => {
    const [actions, setActions] = useState(null);
    const [loadFailed, setLoadFailed] = useState(false);
    const [deleteRequest, setDeleteRequest] = useState(null);

    const loadActions = useCallback(async () => {
        try {
            const loadedActions = await scheduledActionService.getActions();

            setActions(Array.isArray(loadedActions) ? loadedActions : []);
            setLoadFailed(false);
        } catch (caughtError) {
            log.error('[ScheduledActionSettings] Failed to load scheduled actions', caughtError);
            setLoadFailed(true);
        }
    }, []);

    useEffect(() => {
        void loadActions();
    }, [loadActions]);

    const replaceAction = (updatedAction) => {
        setActions((currentActions) => (currentActions ?? []).map((action) => (
            action.id === updatedAction.id ? updatedAction : action
        )));
    };

    const handleDeleted = (deletedAction) => {
        setActions((currentActions) => (currentActions ?? []).filter((action) => action.id !== deletedAction.id));
        setDeleteRequest(null);
        toast(`Deleted ${deletedAction.title}.`);
    };

    return (
        <div className="scheduled-settings">
            <h2>Scheduled</h2>
            <p className="settings-content-subtitle">
                Reminders and requests that run later. Each one arrives as a new chat.
            </p>

            {loadFailed && (
                <div className="scheduled-error" role="alert">
                    <span>Could not load your scheduled actions.</span>
                    <button type="button" className="scheduled-button" onClick={() => void loadActions()}>Retry</button>
                </div>
            )}

            {!loadFailed && actions === null && <p className="scheduled-muted" role="status">Loading…</p>}

            {!loadFailed && actions?.length === 0 && (
                <div className="scheduled-empty">
                    <p>Nothing scheduled. Ask in a chat, for example:</p>
                    <ul>
                        <li>Remind me to call the dentist tomorrow at 9</li>
                        <li>Every weekday at 7, summarize my unread email</li>
                    </ul>
                </div>
            )}

            {!loadFailed && actions?.length > 0 && (
                <ul className="scheduled-list">
                    {actions.map((action) => (
                        <li key={action.id}>
                            <ScheduledActionCard
                                action={action}
                                onActionChanged={replaceAction}
                                onReloadActions={loadActions}
                                onDeleteRequested={setDeleteRequest}
                            />
                        </li>
                    ))}
                </ul>
            )}

            {deleteRequest && (
                <DeleteScheduledActionDialog
                    action={deleteRequest}
                    onCancel={() => setDeleteRequest(null)}
                    onDeleted={handleDeleted}
                />
            )}
        </div>
    );
};

export default ScheduledActionSettings;
