import { vi } from 'vitest';

Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(), // Deprecated
        removeListener: vi.fn(), // Deprecated
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
    })),
});

/*
 * jsdom does not implement ResizeObserver, and the chat history virtualizer constructs one per
 * mounted row to measure it. The stub only has to exist — rows never resize under test, and the
 * virtualizer falls back to its `initialRect` and size estimates.
 */
vi.stubGlobal('ResizeObserver', class ResizeObserverStub {
    observe() {}

    unobserve() {}

    disconnect() {}
});

const hasUsableLocalStorage = () => {
    try {
        return typeof window.localStorage?.getItem === 'function';
    } catch {
        return false;
    }
};

class MemoryStorage {
    #entries = new Map();

    get length() {
        return this.#entries.size;
    }

    key(index) {
        return [...this.#entries.keys()][index] ?? null;
    }

    getItem(key) {
        return this.#entries.has(String(key)) ? this.#entries.get(String(key)) : null;
    }

    setItem(key, value) {
        this.#entries.set(String(key), String(value));
    }

    removeItem(key) {
        this.#entries.delete(String(key));
    }

    clear() {
        this.#entries.clear();
    }
}

if (!hasUsableLocalStorage()) {
    const memoryStorage = new MemoryStorage();

    Object.defineProperty(window, 'localStorage', {configurable: true, value: memoryStorage});
    Object.defineProperty(globalThis, 'localStorage', {configurable: true, value: memoryStorage});
}
