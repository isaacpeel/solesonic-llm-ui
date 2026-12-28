import {useEffect, useRef, useState} from "react";
import {Navigate, useParams} from "react-router";
import PropTypes from "prop-types";
import {FiAlertCircle} from "react-icons/fi";

import {useKeycloak} from "../../providers/KeycloakProvider.jsx";
import {sectionPath, SETTINGS_SECTIONS} from "../settingsSections.js";
import {DEFAULT_ADMIN_GALLERY_LEVEL, DEFAULT_GALLERY_LEVEL, findGalleryLevel, visibleGalleryLevels} from "./galleryLevels.js";
import {DEFAULT_MEDIA_FILTER, kindsForFilter, MEDIA_FILTERS} from "./mediaItems.js";
import useMediaFeed from "./useMediaFeed.js";
import MediaTile from "./MediaTile.jsx";
import MediaViewer from "./MediaViewer.jsx";
import GalleryUserFilter from "./GalleryUserFilter.jsx";
import "./MediaGallery.css";

const EMPTY_HINTS = {
    all: "No images, videos or 3D models yet.",
    images: "No images yet.",
    videos: "No videos yet.",
    models: "No 3D models yet."
};

function GalleryFeed({filter, admin, userId}) {
    const {items, loading, error, hasMore, loadMore, replaceItem, removeItem} = useMediaFeed({
        kinds: kindsForFilter(filter),
        admin,
        userId
    });
    const [viewerIndex, setViewerIndex] = useState(null);
    const sentinelRef = useRef(null);

    useEffect(() => {
        void loadMore();
    }, [loadMore]);

    useEffect(() => {
        const sentinel = sentinelRef.current;

        if (!sentinel || !hasMore || typeof IntersectionObserver === "undefined") {
            return undefined;
        }

        const observer = new IntersectionObserver((entries) => {
            if (entries.some((entry) => entry.isIntersecting)) {
                void loadMore();
            }
        });

        observer.observe(sentinel);

        return () => observer.disconnect();
    }, [hasMore, loadMore, items.length]);

    const handleDeleted = (key) => {
        const deletedIndex = items.findIndex((item) => item.key === key);
        const remaining = items.length - 1;

        removeItem(key);

        if (viewerIndex === null) {
            return;
        }

        if (remaining <= 0) {
            setViewerIndex(null);
        } else if (deletedIndex < viewerIndex || viewerIndex >= remaining) {
            setViewerIndex(Math.max(0, viewerIndex - 1));
        }
    };

    return (
        <>
            {error && (
                <div className="media-gallery-status-message media-gallery-status-message--error">
                    <FiAlertCircle/>
                    {error}
                </div>
            )}

            {items.length > 0 ? (
                <div className="media-gallery-grid">
                    {items.map((item, itemIndex) => (
                        <MediaTile key={item.key} item={item} admin={admin} onOpen={() => setViewerIndex(itemIndex)}/>
                    ))}
                </div>
            ) : (
                !loading && !error && <div className="media-gallery-empty-hint">{EMPTY_HINTS[filter]}</div>
            )}

            {hasMore && <div ref={sentinelRef} className="media-gallery-sentinel" aria-hidden="true"/>}

            <div className="media-gallery-loading" role="status" aria-live="polite">
                {loading ? "Loading…" : ""}
            </div>

            {viewerIndex !== null && items[viewerIndex] && (
                <MediaViewer
                    items={items}
                    index={viewerIndex}
                    admin={admin}
                    hasMore={hasMore}
                    loadingMore={loading}
                    onIndexChange={setViewerIndex}
                    onLoadMore={loadMore}
                    onClose={() => setViewerIndex(null)}
                    onRenamed={replaceItem}
                    onDeleted={handleDeleted}
                />
            )}
        </>
    );
}

GalleryFeed.propTypes = {
    filter: PropTypes.string.isRequired,
    admin: PropTypes.bool.isRequired,
    userId: PropTypes.string
};

const MediaGallery = ({section = SETTINGS_SECTIONS.USER}) => {
    const {level} = useParams();
    const {hasRole} = useKeycloak();
    const [filter, setFilter] = useState(DEFAULT_MEDIA_FILTER);
    const [userIdFilter, setUserIdFilter] = useState("");

    const galleryLevel = findGalleryLevel(level);
    const availableLevels = visibleGalleryLevels(hasRole, section);
    const levelAllowed = Boolean(galleryLevel) && availableLevels.some((candidate) => candidate.level === galleryLevel.level);
    const admin = section === SETTINGS_SECTIONS.ADMIN;

    if (!levelAllowed) {
        if (availableLevels.length === 0) {
            return null;
        }

        const defaultLevel = admin ? DEFAULT_ADMIN_GALLERY_LEVEL : DEFAULT_GALLERY_LEVEL;
        return <Navigate to={sectionPath(section, `gallery/${defaultLevel}`)} replace/>;
    }

    return (
        <div className="media-gallery">
            <h2>Gallery</h2>
            <p className="settings-content-subtitle">{galleryLevel.subtitle}</p>

            <div className="media-gallery-controls">
                <div className="media-gallery-filter" role="radiogroup" aria-label="Show">
                    {MEDIA_FILTERS.map((mediaFilter) => (
                        <button
                            key={mediaFilter.value}
                            type="button"
                            role="radio"
                            aria-checked={filter === mediaFilter.value}
                            className={`media-gallery-filter-option ${filter === mediaFilter.value ? "active" : ""}`}
                            onClick={() => setFilter(mediaFilter.value)}
                        >
                            {mediaFilter.label}
                        </button>
                    ))}
                </div>

                {admin && <GalleryUserFilter value={userIdFilter} onChange={setUserIdFilter}/>}
            </div>

            <GalleryFeed
                key={`${filter}:${admin}:${userIdFilter}`}
                filter={filter}
                admin={admin}
                userId={userIdFilter || null}
            />
        </div>
    );
};

MediaGallery.propTypes = {
    section: PropTypes.oneOf(Object.values(SETTINGS_SECTIONS))
};

export default MediaGallery;
