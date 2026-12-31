import {useRef} from 'react';

const DIRECTION_LOCK_PIXELS = 10;
const OPEN_OFFSET_PIXELS = 72;
const MAX_OFFSET_PIXELS = 96;
const TOGGLE_OFFSET_PIXELS = 48;
const OWN_GESTURE_SELECTOR = 'canvas, video, audio, input, textarea, select';

function hasOwnHorizontalGesture(target, boundary) {
    if (target.closest(OWN_GESTURE_SELECTOR)) {
        return true;
    }

    for (let element = target; element && element !== boundary; element = element.parentElement) {
        if (element.scrollWidth > element.clientWidth && ['auto', 'scroll'].includes(getComputedStyle(element).overflowX)) {
            return true;
        }
    }

    return false;
}

function useSwipeReveal({enabled, open, onOpen, onClose}) {
    const surfaceRef = useRef(null);
    const gestureRef = useRef(null);

    const reset = () => {
        gestureRef.current = null;
        surfaceRef.current?.removeAttribute('data-dragging');
        surfaceRef.current?.style.removeProperty('--swipe-offset');
    };

    const handleTouchStart = (event) => {
        reset();

        if (!enabled || event.touches.length !== 1 || !event.currentTarget.contains(event.target)
            || (!open && hasOwnHorizontalGesture(event.target, event.currentTarget))) {
            return;
        }

        const {clientX, clientY} = event.touches[0];
        gestureRef.current = {startX: clientX, startY: clientY, swiping: false, offset: 0};
    };

    const handleTouchMove = (event) => {
        const gesture = gestureRef.current;
        const surface = surfaceRef.current;

        if (!gesture || !surface) {
            return;
        }

        if (!enabled || event.touches.length !== 1) {
            reset();
            return;
        }

        const leftward = gesture.startX - event.touches[0].clientX;
        const vertical = Math.abs(event.touches[0].clientY - gesture.startY);

        if (!gesture.swiping) {
            const horizontal = Math.abs(leftward);

            if (Math.max(horizontal, vertical) < DIRECTION_LOCK_PIXELS) {
                return;
            }

            if (horizontal <= vertical || (!open && leftward < 0)) {
                reset();
                return;
            }

            gesture.swiping = true;
            surface.setAttribute('data-dragging', '');

            if (!open) {
                surface.style.setProperty('--swipe-y', `${gesture.startY - surface.getBoundingClientRect().top}px`);
            }
        }

        const startOffset = open ? OPEN_OFFSET_PIXELS : 0;
        gesture.offset = Math.min(Math.max(startOffset + leftward, 0), MAX_OFFSET_PIXELS);
        surface.style.setProperty('--swipe-offset', `${-gesture.offset}px`);
    };

    const handleTouchEnd = () => {
        const gesture = gestureRef.current;
        reset();

        if (!enabled || !gesture?.swiping) {
            return;
        }

        const staysOpen = gesture.offset >= TOGGLE_OFFSET_PIXELS;

        if (staysOpen && !open) {
            onOpen();
        } else if (!staysOpen && open) {
            onClose();
        }
    };

    return {
        surfaceRef,
        swipeHandlers: {
            onTouchStart: handleTouchStart,
            onTouchMove: handleTouchMove,
            onTouchEnd: handleTouchEnd,
            onTouchCancel: reset,
        },
    };
}

export default useSwipeReveal;
