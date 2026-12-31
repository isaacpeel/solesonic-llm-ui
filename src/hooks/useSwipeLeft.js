import {useRef} from 'react';

const DIRECTION_LOCK_PIXELS = 10;
const TRIGGER_PIXELS = 72;
const MAX_OFFSET_PIXELS = 96;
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

function useSwipeLeft({enabled, onSwipeLeft}) {
    const surfaceRef = useRef(null);
    const gestureRef = useRef(null);

    const moveSurface = (offset) => {
        const surface = surfaceRef.current;

        if (!surface) {
            return;
        }

        surface.classList.toggle('message-swipe--dragging', offset > 0);
        surface.classList.toggle('message-swipe--armed', offset >= TRIGGER_PIXELS);
        surface.style.setProperty('--swipe-offset', `${-offset}px`);
    };

    const reset = () => {
        gestureRef.current = null;
        moveSurface(0);
    };

    const handleTouchStart = (event) => {
        reset();

        if (!enabled || event.touches.length !== 1 || !event.currentTarget.contains(event.target)
            || hasOwnHorizontalGesture(event.target, event.currentTarget)) {
            return;
        }

        const {clientX, clientY} = event.touches[0];
        gestureRef.current = {startX: clientX, startY: clientY, swiping: false, offset: 0};
    };

    const handleTouchMove = (event) => {
        const gesture = gestureRef.current;

        if (!gesture) {
            return;
        }

        if (!enabled || event.touches.length !== 1) {
            reset();
            return;
        }

        const leftward = gesture.startX - event.touches[0].clientX;
        const vertical = Math.abs(event.touches[0].clientY - gesture.startY);

        if (!gesture.swiping) {
            if (Math.max(Math.abs(leftward), vertical) < DIRECTION_LOCK_PIXELS) {
                return;
            }

            if (leftward <= vertical) {
                reset();
                return;
            }

            gesture.swiping = true;
        }

        gesture.offset = Math.min(Math.max(leftward, 0), MAX_OFFSET_PIXELS);
        moveSurface(gesture.offset);
    };

    const handleTouchEnd = () => {
        const triggered = enabled && gestureRef.current?.offset >= TRIGGER_PIXELS;
        reset();

        if (triggered) {
            onSwipeLeft();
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

export default useSwipeLeft;
