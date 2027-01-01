import {useCallback, useEffect, useRef, useState} from 'react';

/*
 * The transcript is never auto-scrolled, so a streaming answer runs off the bottom of the
 * viewport and the user has no idea how far behind they are. Report whether the transcript
 * is parked away from its end so the screen can offer a jump-to-bottom control.
 *
 * The scroller is resolved at measure time rather than assumed. Nothing gives body/#root a
 * height, so the document is what scrolls, and `.chat-content` must not be a scroll container
 * or the sticky delete button stops following the page; the container only takes over if a
 * layout change ever makes it scroll. Whichever it is, listening on window catches both — scroll events from the
 * document arrive there, and container scrolls reach it during the capture phase.
 *
 * Because the document is the scroller, `.chat-content`'s margin-bottom (reserved so the
 * last message clears the fixed composer) counts as real, invisible scrollHeight below the
 * visual end of the transcript — the composer itself is position: fixed and contributes
 * nothing to flow height. That margin varies (plain/tray/caption, plus a safe-area inset),
 * so a flat "close enough" threshold either misses it or gets stale the moment the composer
 * changes size. Reading the composer's own live rendered height via `composerRef` instead
 * gives the true current gap for free, tray/caption/safe-area already baked in.
 *
 * A scroll listener alone is not enough: while a reply streams, the content grows without
 * the user scrolling. Passing the streaming history as `contentDependency` re-measures
 * after every append, and a ResizeObserver covers height changes the render does not
 * account for (viewport resize, composer tray opening, images finishing their load).
 */
const BOTTOM_THRESHOLD_PIXELS = 48;
const BOTTOM_THRESHOLD_SLOP_PIXELS = 8;

function useScrollToBottom(contentDependency, composerRef) {
    const scrollContainerRef = useRef(null);
    const [isScrolledAwayFromBottom, setIsScrolledAwayFromBottom] = useState(false);

    const resolveScrollingElement = useCallback(() => {
        const scrollContainer = scrollContainerRef.current;

        if (scrollContainer && scrollContainer.scrollHeight > scrollContainer.clientHeight + 1) {
            return scrollContainer;
        }

        return document.scrollingElement || document.documentElement;
    }, []);

    const resolveBottomThreshold = useCallback(() => {
        const composerClearance = composerRef?.current?.getBoundingClientRect().height;

        return composerClearance > 0
            ? composerClearance + BOTTOM_THRESHOLD_SLOP_PIXELS
            : BOTTOM_THRESHOLD_PIXELS;
    }, [composerRef]);

    const measureScrollPosition = useCallback(() => {
        const scrollingElement = resolveScrollingElement();

        if (!scrollingElement) {
            return;
        }

        const distanceFromBottom = scrollingElement.scrollHeight - scrollingElement.scrollTop - scrollingElement.clientHeight;
        setIsScrolledAwayFromBottom(distanceFromBottom > resolveBottomThreshold());
    }, [resolveScrollingElement, resolveBottomThreshold]);

    useEffect(() => {
        measureScrollPosition();

        window.addEventListener('scroll', measureScrollPosition, {passive: true, capture: true});
        window.addEventListener('resize', measureScrollPosition);

        /* Absent in some test environments; the listeners above still carry the common cases. */
        const resizeObserver = typeof ResizeObserver === 'function'
            ? new ResizeObserver(measureScrollPosition)
            : null;

        if (resizeObserver) {
            if (scrollContainerRef.current) {
                resizeObserver.observe(scrollContainerRef.current);
            }

            if (composerRef?.current) {
                resizeObserver.observe(composerRef.current);
            }
        }

        return () => {
            window.removeEventListener('scroll', measureScrollPosition, {capture: true});
            window.removeEventListener('resize', measureScrollPosition);
            resizeObserver?.disconnect();
        };
    }, [measureScrollPosition, composerRef]);

    useEffect(() => {
        measureScrollPosition();
    }, [measureScrollPosition, contentDependency]);

    const scrollToBottom = useCallback(() => {
        const scrollingElement = resolveScrollingElement();

        if (!scrollingElement) {
            return;
        }

        if (typeof scrollingElement.scrollTo === 'function') {
            scrollingElement.scrollTo({top: scrollingElement.scrollHeight, behavior: 'smooth'});
            return;
        }

        scrollingElement.scrollTop = scrollingElement.scrollHeight;
    }, [resolveScrollingElement]);

    return {scrollContainerRef, isScrolledAwayFromBottom, scrollToBottom};
}

export default useScrollToBottom;
