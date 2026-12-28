import {useCallback, useEffect, useRef, useState} from "react";
import log from "loglevel";

import generatedImageService from "../../service/GeneratedImageService.js";
import {listAllVideos, listVideos} from "../../service/VideoGenerationService.js";
import {listAllModels3d, listModels3d} from "../../service/Model3dService.js";
import {
    emptySource,
    hasMoreMedia,
    imageMediaItem,
    MEDIA_KINDS,
    model3dMediaItem,
    sourceNeedsPage,
    takeMerged,
    videoMediaItem,
    withPage
} from "./mediaItems.js";

export const MEDIA_PAGE_SIZE = 20;

const userFilter = (userId) => userId ? {userId} : {};

const SOURCES = {
    [MEDIA_KINDS.IMAGE]: {
        toItem: imageMediaItem,
        fetchPage: (admin, userId, page) => admin
            ? generatedImageService.findAllImages(userFilter(userId), page, MEDIA_PAGE_SIZE)
            : generatedImageService.findMyImages(page, MEDIA_PAGE_SIZE)
    },
    [MEDIA_KINDS.VIDEO]: {
        toItem: videoMediaItem,
        fetchPage: (admin, userId, page) => admin
            ? listAllVideos(userFilter(userId), page, MEDIA_PAGE_SIZE)
            : listVideos(page, MEDIA_PAGE_SIZE)
    },
    [MEDIA_KINDS.MODEL_3D]: {
        toItem: model3dMediaItem,
        fetchPage: (admin, userId, page) => admin
            ? listAllModels3d(userFilter(userId), page, MEDIA_PAGE_SIZE)
            : listModels3d(page, MEDIA_PAGE_SIZE)
    }
};

/*
 * One newest-first feed over the image, video and 3D model listings. The caller remounts it (by key) when
 * the kinds, the section or the user filter change, so it never has to reset itself.
 */
function useMediaFeed({kinds, admin, userId}) {
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [hasMore, setHasMore] = useState(true);

    const sourcesRef = useRef(null);
    const inflightRef = useRef(null);
    const activeRef = useRef(true);

    if (sourcesRef.current === null) {
        sourcesRef.current = Object.fromEntries(kinds.map((kind) => [kind, emptySource()]));
    }

    useEffect(() => {
        activeRef.current = true;

        return () => {
            activeRef.current = false;
        };
    }, []);

    const loadPage = useCallback(async () => {
        setLoading(true);

        try {
            let sources = sourcesRef.current;
            const collected = [];

            while (collected.length < MEDIA_PAGE_SIZE && hasMoreMedia(sources)) {
                const needingPage = Object.entries(sources).filter(([, source]) => sourceNeedsPage(source));

                if (needingPage.length > 0) {
                    const pages = await Promise.all(needingPage.map(([kind, source]) => {
                        return SOURCES[kind].fetchPage(admin, userId, source.nextPage);
                    }));

                    if (!activeRef.current) {
                        return 0;
                    }

                    sources = {...sources};

                    needingPage.forEach(([kind, source], pageIndex) => {
                        const paged = pages[pageIndex];
                        const pageItems = (paged?.content ?? []).map(SOURCES[kind].toItem);

                        sources[kind] = withPage(source, pageItems, paged?.page?.totalPages ?? 0);
                    });
                }

                const merged = takeMerged(sources);
                sources = merged.sources;
                collected.push(...merged.emitted);

                if (needingPage.length === 0 && merged.emitted.length === 0) {
                    break;
                }
            }

            sourcesRef.current = sources;
            setItems((currentItems) => [...currentItems, ...collected]);
            setHasMore(hasMoreMedia(sources));
            setError("");

            return collected.length;
        } catch (caughtError) {
            if (activeRef.current) {
                log.error('[useMediaFeed] Failed to load media:', caughtError);
                setError(`Error loading media: ${caughtError}`);
            }

            return 0;
        } finally {
            if (activeRef.current) {
                setLoading(false);
            }
        }
    }, [admin, userId]);

    /*
     * Resolves to how many items the load added. A call made while a load is in flight shares it,
     * so a caller waiting for the next item always sees that load's outcome.
     */
    const loadMore = useCallback(() => {
        if (inflightRef.current) {
            return inflightRef.current;
        }

        if (!hasMoreMedia(sourcesRef.current)) {
            return Promise.resolve(0);
        }

        inflightRef.current = loadPage().finally(() => {
            inflightRef.current = null;
        });

        return inflightRef.current;
    }, [loadPage]);

    const replaceItem = useCallback((updatedItem) => {
        setItems((currentItems) => currentItems.map((item) => item.key === updatedItem.key ? updatedItem : item));
    }, []);

    const removeItem = useCallback((key) => {
        setItems((currentItems) => currentItems.filter((item) => item.key !== key));
    }, []);

    return {items, loading, error, hasMore, loadMore, replaceItem, removeItem};
}

export default useMediaFeed;
