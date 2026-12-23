import {useEffect, useRef, useState} from "react";
import {createPortal} from "react-dom";
import PropTypes from "prop-types";
import log from "loglevel";

import "./DeleteMemoryDialog.css";
import "./MemoryCategories.css";
import {handleDialogKeyDown} from "../../util/dialogFocus.js";
import memoryCategoryService from "../../service/MemoryCategoryService.js";
import {CATEGORY_MOVES, categoryErrorMessage} from "./memoryCategoryPaths.js";

const MOVE_COPY = {
    [CATEGORY_MOVES.RENAME]: {
        title: "Rename category",
        confirm: "Rename",
        confirming: "Renaming…",
        failed: "Could not rename the category. Please try again.",
    },
    [CATEGORY_MOVES.MERGE]: {
        title: "Merge category",
        confirm: "Merge",
        confirming: "Merging…",
        failed: "Could not merge the category. Please try again.",
    },
};

function MoveCategoryDialog({move, path, targets = [], onCancel, onMoved}) {
    const isMerge = move === CATEGORY_MOVES.MERGE;
    const copy = MOVE_COPY[move];

    const [target, setTarget] = useState(isMerge ? "" : path);
    const [saving, setSaving] = useState(false);
    const [saveError, setSaveError] = useState(null);

    const dialogRef = useRef(null);
    const targetRef = useRef(null);

    const trimmedTarget = target.trim();
    const canSubmit = Boolean(trimmedTarget) && trimmedTarget !== path && !saving;

    useEffect(() => {
        const previouslyFocused = document.activeElement;

        targetRef.current?.focus();

        return () => {
            previouslyFocused?.focus?.();
        };
    }, []);

    const handleSubmit = async (event) => {
        event.preventDefault();

        if (!canSubmit) {
            return;
        }

        setSaving(true);
        setSaveError(null);

        try {
            if (isMerge) {
                await memoryCategoryService.mergeCategory(path, trimmedTarget);
            } else {
                await memoryCategoryService.renameCategory(path, trimmedTarget);
            }

            onMoved();
        } catch (caughtError) {
            log.error(`[MoveCategoryDialog] Could not ${move} a category`, caughtError.status);
            setSaveError(categoryErrorMessage(caughtError, copy.failed));
            setSaving(false);
            targetRef.current?.focus();
        }
    };

    const handleKeyDown = (event) => handleDialogKeyDown(event, {
        containerElement: dialogRef.current,
        onDismiss: saving ? () => {} : onCancel,
    });

    return createPortal(
        <div className="memory-dialog-backdrop" role="presentation" onKeyDown={handleKeyDown}>
            <form
                ref={dialogRef}
                className="memory-dialog"
                role="dialog"
                aria-modal="true"
                aria-labelledby="move-category-dialog-title"
                onSubmit={handleSubmit}
            >
                <h3 className="memory-dialog-title" id="move-category-dialog-title">{copy.title}</h3>

                <div className="memory-category-field">
                    <label htmlFor="move-category-target">{isMerge ? "Merge into" : "New name"}</label>
                    {isMerge ? (
                        <select
                            id="move-category-target"
                            ref={targetRef}
                            className="memory-category-input"
                            value={target}
                            onChange={(event) => setTarget(event.target.value)}
                        >
                            <option value="" disabled>Choose a category</option>
                            {targets.map((candidate) => (
                                <option key={candidate} value={candidate}>{candidate}</option>
                            ))}
                        </select>
                    ) : (
                        <input
                            id="move-category-target"
                            ref={targetRef}
                            type="text"
                            className="memory-category-input"
                            value={target}
                            onChange={(event) => setTarget(event.target.value)}
                        />
                    )}
                </div>

                <p className="memory-dialog-body">
                    {isMerge
                        ? `"${path}" and everything under it will become part of ${trimmedTarget ? `"${trimmedTarget}"` : "the category you choose"}, for all users and kinds. This cannot be undone.`
                        : `"${path}" and everything under it will be renamed, for all users and kinds.`}
                </p>

                {saveError && <p className="memory-dialog-error" role="alert">{saveError}</p>}

                <div className="memory-dialog-actions">
                    <button type="button" className="memory-dialog-cancel" disabled={saving} onClick={onCancel}>
                        Cancel
                    </button>

                    <button type="submit" className={isMerge ? "memory-dialog-confirm" : undefined} disabled={!canSubmit}>
                        {saving ? copy.confirming : copy.confirm}
                    </button>
                </div>
            </form>
        </div>,
        document.body
    );
}

MoveCategoryDialog.propTypes = {
    move: PropTypes.oneOf(Object.values(CATEGORY_MOVES)).isRequired,
    path: PropTypes.string.isRequired,
    targets: PropTypes.arrayOf(PropTypes.string),
    onCancel: PropTypes.func.isRequired,
    onMoved: PropTypes.func.isRequired,
};

export default MoveCategoryDialog;
