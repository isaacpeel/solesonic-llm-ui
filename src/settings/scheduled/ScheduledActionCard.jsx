import {useState} from "react";
import PropTypes from "prop-types";
import {Link} from "react-router";
import {toast} from "react-toastify";
import log from "loglevel";

import scheduledActionService, {ACTION_KINDS, ACTION_REPEATS, ACTION_STATUSES} from "../../service/ScheduledActionService.js";

const MAXIMUM_TITLE_LENGTH = 120;
const MAXIMUM_INSTRUCTIONS_LENGTH = 4000;
const MINUTE_INPUT_LENGTH = "2027-01-15T07:00".length;

const describeTime = (timestamp) => new Date(timestamp).toLocaleString(undefined, {dateStyle: "medium", timeStyle: "short"});

const repeatLabel = (repeats) => ACTION_REPEATS.find(({value}) => value === repeats)?.label ?? repeats;

function ScheduledActionCard({action, onActionChanged, onReloadActions, onDeleteRequested}) {
    const [busy, setBusy] = useState(false);
    const [draft, setDraft] = useState(null);
    const [editError, setEditError] = useState(null);

    const active = action.status === ACTION_STATUSES.ACTIVE;
    const reminder = action.kind === ACTION_KINDS.REMINDER;

    const applyChange = async (changes) => {
        setBusy(true);
        setEditError(null);

        try {
            onActionChanged(await scheduledActionService.updateAction(action.id, changes));
            setDraft(null);
        } catch (caughtError) {
            if (caughtError?.status === 404) {
                toast.error("That has already run or been deleted.");
                void onReloadActions();
            } else if (caughtError?.status === 400) {
                const message = "Couldn't save. The time must be in the future, and nothing can be blank.";

                if (draft) {
                    setEditError(message);
                } else {
                    toast.error("Its time has passed. Edit it to pick a new one.");
                }
            } else {
                log.error('[ScheduledActionCard] Failed to update a scheduled action', action.id, caughtError);
                toast.error("Couldn't update this. Please try again.");
            }
        } finally {
            setBusy(false);
        }
    };

    const startEdit = () => {
        setEditError(null);
        setDraft({
            title: action.title,
            instructions: action.instructions,
            startsAt: action.startsAt.slice(0, MINUTE_INPUT_LENGTH),
            repeats: action.repeats,
        });
    };

    const changeDraft = (field) => (event) => {
        const {value} = event.target;
        setDraft((currentDraft) => ({...currentDraft, [field]: value}));
    };

    const handleSave = (event) => {
        event.preventDefault();

        const timeChanged = draft.startsAt !== action.startsAt.slice(0, MINUTE_INPUT_LENGTH) || draft.repeats !== action.repeats;

        void applyChange({
            title: draft.title,
            instructions: draft.instructions,
            ...(timeChanged && {startsAt: draft.startsAt, repeats: draft.repeats}),
        });
    };

    if (draft) {
        return (
            <form className="scheduled-card" onSubmit={handleSave}>
                <label className="scheduled-field">
                    <span>Name</span>
                    <input type="text" value={draft.title} maxLength={MAXIMUM_TITLE_LENGTH} required disabled={busy}
                           onChange={changeDraft("title")}/>
                </label>
                <label className="scheduled-field">
                    <span>{reminder ? "Reminder" : "Request"}</span>
                    <textarea rows={3} value={draft.instructions} maxLength={MAXIMUM_INSTRUCTIONS_LENGTH} required disabled={busy}
                              onChange={changeDraft("instructions")}/>
                </label>
                <label className="scheduled-field">
                    <span>Starts</span>
                    <input type="datetime-local" value={draft.startsAt} required disabled={busy} onChange={changeDraft("startsAt")}/>
                </label>
                <label className="scheduled-field">
                    <span>Repeats</span>
                    <select value={draft.repeats} disabled={busy} onChange={changeDraft("repeats")}>
                        {ACTION_REPEATS.map(({value, label}) => <option key={value} value={value}>{label}</option>)}
                    </select>
                </label>

                {editError && <p className="scheduled-field-error" role="alert">{editError}</p>}

                <div className="scheduled-actions">
                    <button type="submit" className="scheduled-button scheduled-button-primary" disabled={busy}>Save</button>
                    <button type="button" className="scheduled-button" disabled={busy} onClick={() => setDraft(null)}>Cancel</button>
                </div>
            </form>
        );
    }

    return (
        <article className="scheduled-card">
            <header className="scheduled-header">
                <h3>{action.title}</h3>
                <span className="scheduled-badge">{reminder ? "Reminder" : "Request"}</span>
                {!active && <span className="scheduled-badge">Paused</span>}
            </header>

            <p className="scheduled-instructions">{action.instructions}</p>

            <ul className="scheduled-facts">
                <li>{repeatLabel(action.repeats)}</li>
                {active && <li>{`Next: ${describeTime(action.nextRunAt)}`}</li>}
                {action.lastChatId && (
                    <li><Link to={`/chat/${encodeURIComponent(action.lastChatId)}`}>{`Last: ${describeTime(action.lastRunAt)}`}</Link></li>
                )}
            </ul>

            <div className="scheduled-actions">
                <button type="button" className="scheduled-button" disabled={busy}
                        onClick={() => void applyChange({status: active ? ACTION_STATUSES.PAUSED : ACTION_STATUSES.ACTIVE})}>
                    {active ? "Pause" : "Resume"}
                </button>
                <button type="button" className="scheduled-button" disabled={busy} onClick={startEdit}>Edit</button>
                <button type="button" className="scheduled-button scheduled-button-destructive" disabled={busy}
                        onClick={() => onDeleteRequested(action)}>
                    Delete
                </button>
            </div>
        </article>
    );
}

ScheduledActionCard.propTypes = {
    action: PropTypes.shape({
        id: PropTypes.string.isRequired,
        kind: PropTypes.string.isRequired,
        title: PropTypes.string.isRequired,
        instructions: PropTypes.string.isRequired,
        startsAt: PropTypes.string.isRequired,
        repeats: PropTypes.string.isRequired,
        status: PropTypes.string.isRequired,
        nextRunAt: PropTypes.string.isRequired,
        lastRunAt: PropTypes.string,
        lastChatId: PropTypes.string,
    }).isRequired,
    onActionChanged: PropTypes.func.isRequired,
    onReloadActions: PropTypes.func.isRequired,
    onDeleteRequested: PropTypes.func.isRequired,
};

export default ScheduledActionCard;
