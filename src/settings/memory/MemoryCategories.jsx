import {useEffect, useState} from "react";
import PropTypes from "prop-types";
import {Link} from "react-router";
import {FiAlertCircle} from "react-icons/fi";
import log from "loglevel";

import memoryCategoryService from "../../service/MemoryCategoryService.js";
import MoveCategoryDialog from "./MoveCategoryDialog.jsx";
import {MEMORY_KINDS, NO_ADMIN_ACCESS_MESSAGE} from "./memoryLabels.js";
import {
    allGroups,
    CATEGORY_MOVES,
    categoryErrorMessage,
    categoryMemoriesPath,
    categoryTree,
    isInGroup,
} from "./memoryCategoryPaths.js";
import "./MemoryCategories.css";

const LOAD_FAILED_MESSAGE = "Could not load categories.";
const ADD_FAILED_MESSAGE = "Could not add the category. Please try again.";

const KINDS = [MEMORY_KINDS.FACT, MEMORY_KINDS.PREFERENCE, MEMORY_KINDS.INSTRUCTION];

function CategoryActions({path, onMove}) {
    return (
        <span className="memory-category-actions">
            <button
                type="button"
                className="memory-link-button"
                aria-label={`Rename ${path}`}
                onClick={() => onMove({move: CATEGORY_MOVES.RENAME, path})}
            >
                Rename
            </button>
            <button
                type="button"
                className="memory-link-button"
                aria-label={`Merge ${path}`}
                onClick={() => onMove({move: CATEGORY_MOVES.MERGE, path})}
            >
                Merge
            </button>
        </span>
    );
}

CategoryActions.propTypes = {
    path: PropTypes.string.isRequired,
    onMove: PropTypes.func.isRequired,
};

function CategoryNodes({nodes, kind, onMove}) {
    return (
        <ul className="memory-category-list">
            {nodes.map((node) => (
                <li key={node.path}>
                    <div className="memory-category-node">
                        <Link to={categoryMemoriesPath(kind, node.path)} className="memory-category-link">{node.name}</Link>
                        <CategoryActions path={node.path} onMove={onMove}/>
                    </div>

                    {node.children.length > 0 && <CategoryNodes nodes={node.children} kind={kind} onMove={onMove}/>}
                </li>
            ))}
        </ul>
    );
}

CategoryNodes.propTypes = {
    nodes: PropTypes.array.isRequired,
    kind: PropTypes.string.isRequired,
    onMove: PropTypes.func.isRequired,
};

function AddCategoryForm({onAdded}) {
    const [path, setPath] = useState("");
    const [saving, setSaving] = useState(false);
    const [saveError, setSaveError] = useState(null);

    const trimmedPath = path.trim();

    const handleSubmit = async (event) => {
        event.preventDefault();

        if (!trimmedPath || saving) {
            return;
        }

        setSaving(true);
        setSaveError(null);

        try {
            await memoryCategoryService.addCategory(trimmedPath);
            setPath("");
            onAdded();
        } catch (caughtError) {
            log.error('[AddCategoryForm] Add failed', caughtError.status);
            setSaveError(categoryErrorMessage(caughtError, ADD_FAILED_MESSAGE));
        } finally {
            setSaving(false);
        }
    };

    return (
        <form className="memory-category-add" onSubmit={handleSubmit}>
            <div className="memory-category-field">
                <label htmlFor="add-memory-category">New category</label>
                <div className="memory-category-add-row">
                    <input
                        id="add-memory-category"
                        type="text"
                        className="memory-category-input"
                        value={path}
                        onChange={(event) => setPath(event.target.value)}
                        disabled={saving}
                        placeholder="tv.favorites"
                    />
                    <button type="submit" className="memory-button" disabled={!trimmedPath || saving}>
                        {saving ? "Adding…" : "Add category"}
                    </button>
                </div>
            </div>

            {saveError && <p className="memory-category-error" role="alert">{saveError}</p>}
        </form>
    );
}

AddCategoryForm.propTypes = {
    onAdded: PropTypes.func.isRequired,
};

const MemoryCategories = () => {
    const [categories, setCategories] = useState(null);
    const [loadError, setLoadError] = useState(null);
    const [reloadCount, setReloadCount] = useState(0);
    const [pendingMove, setPendingMove] = useState(null);

    useEffect(() => {
        let current = true;

        memoryCategoryService.findCategories()
            .then((loadedCategories) => {
                if (current) {
                    setCategories(loadedCategories ?? []);
                    setLoadError(null);
                }
            })
            .catch((caughtError) => {
                if (current) {
                    log.error('[MemoryCategories] Load failed', caughtError);
                    setLoadError(caughtError);
                }
            });

        return () => {
            current = false;
        };
    }, [reloadCount]);

    const reload = () => setReloadCount((currentCount) => currentCount + 1);

    const handleMoved = () => {
        setPendingMove(null);
        reload();
    };

    if (loadError?.status === 403) {
        return (
            <div className="memory-status-message memory-status-message-error" role="alert">
                <FiAlertCircle aria-hidden="true"/>
                {NO_ADMIN_ACCESS_MESSAGE}
            </div>
        );
    }

    const loadedCategories = categories ?? [];
    const usedGroups = allGroups(loadedCategories.filter((category) => category.kinds.length > 0));
    const unused = loadedCategories.filter((category) => !usedGroups.includes(category.path));
    const trees = KINDS
        .map((kind) => ({kind, nodes: categoryTree(loadedCategories, kind)}))
        .filter((tree) => tree.nodes.length > 0);

    return (
        <div className="memory-categories">
            <AddCategoryForm onAdded={reload}/>

            {loadError && (
                <div className="memory-status-message memory-status-message-error" role="alert">
                    <FiAlertCircle aria-hidden="true"/>
                    {LOAD_FAILED_MESSAGE}
                    <button type="button" className="memory-button" onClick={reload}>Retry</button>
                </div>
            )}

            {trees.map(({kind, nodes}) => (
                <section key={kind} aria-label={kind.toLowerCase()}>
                    <h3 className="memory-category-heading">{kind.toLowerCase()}</h3>
                    <CategoryNodes nodes={nodes} kind={kind} onMove={setPendingMove}/>
                </section>
            ))}

            {unused.length > 0 && (
                <section aria-label="Unused">
                    <h3 className="memory-category-heading">Unused</h3>
                    <ul className="memory-category-list">
                        {unused.map((category) => (
                            <li key={category.path} className="memory-category-node">
                                <span>{category.path}</span>
                                <CategoryActions path={category.path} onMove={setPendingMove}/>
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            {categories?.length === 0 && !loadError && <p className="memory-empty-hint">No categories yet.</p>}

            {pendingMove && (
                <MoveCategoryDialog
                    move={pendingMove.move}
                    path={pendingMove.path}
                    targets={allGroups(loadedCategories).filter((path) => !isInGroup(pendingMove.path, path))}
                    onCancel={() => setPendingMove(null)}
                    onMoved={handleMoved}
                />
            )}
        </div>
    );
};

export default MemoryCategories;
