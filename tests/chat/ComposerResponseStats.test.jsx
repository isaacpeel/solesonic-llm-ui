import {describe, it, expect, vi} from 'vitest';
import {act, render} from '@testing-library/react';
import ComposerResponseStats from '../../src/chat/composer/ComposerResponseStats.jsx';
import {formatElapsed} from '../../src/util/formatElapsed.js';
import {latestResponseKey, latestResponseStats} from '../../src/chat/message/messageIdentity.js';

const labelFor = (id) => ({'qwen3.5-9b': 'Qwen 3.5'}[id] ?? id);

function renderStats(stats, displayModel, pending = false) {
    return render(<ComposerResponseStats stats={stats} modelPicker={{displayModel, labelFor}} pending={pending}/>).container;
}

describe('ComposerResponseStats', () => {
    it('renders nothing before any reply', () => {
        expect(renderStats(null, 'large').textContent).toBe('');
    });

    it('shows only tok/s when a named model is selected', () => {
        const container = renderStats({modelName: 'qwen3.5-9b', tokensPerSecond: 42.37}, 'large');
        expect(container.textContent).toBe('42.3 tok/s');
        expect(container.querySelector('.composer-response-stats-separator')).toBeNull();
    });

    it('names the routed model before tok/s when auto is selected', () => {
        const container = renderStats({modelName: 'qwen3.5-9b', tokensPerSecond: 42.37}, 'auto');
        expect(container.querySelector('.composer-response-stats-model').textContent).toBe('Qwen 3.5');
        expect(container.textContent).toBe('Qwen 3.542.3 tok/s');
        expect(container.querySelector('.composer-response-stats-model + .composer-response-stats-separator')).not.toBeNull();
    });

    it('shows a pulsing dot and a running timer while a reply is pending', () => {
        vi.useFakeTimers();
        try {
            const container = renderStats({modelName: 'qwen3.5-9b', tokensPerSecond: 42.37}, 'auto', true);
            const stats = container.querySelector('.composer-response-stats');

            expect(stats.getAttribute('aria-busy')).toBe('true');
            expect(container.querySelector('.composer-response-stats-dot')).not.toBeNull();
            expect(container.textContent).toBe('0.0s');

            act(() => {
                vi.advanceTimersByTime(3250);
            });

            expect(container.textContent).toBe('3.2s');
        } finally {
            vi.useRealTimers();
        }
    });

    it('shows the pending label in place of the timer when one is given', () => {
        const {container} = render(
            <ComposerResponseStats stats={null} modelPicker={{displayModel: 'auto', labelFor}} pending pendingLabel="Izzy-Bot is responding"/>
        );

        expect(container.querySelector('[role="status"]').textContent).toBe('Izzy-Bot is responding');
        expect(container.querySelector('.composer-response-stats-dot')).not.toBeNull();
        expect(container.querySelector('.composer-response-stats-speed')).toBeNull();
    });

    it('shows the reply\'s figures, without the dot, once it lands', () => {
        const container = renderStats({modelName: 'qwen3.5-9b', tokensPerSecond: 42.37}, 'large');

        expect(container.querySelector('[aria-busy]')).toBeNull();
        expect(container.querySelector('.composer-response-stats-dot')).toBeNull();
        expect(container.textContent).toBe('42.3 tok/s');
    });

    it('shows nothing when the API reported no rate', () => {
        expect(renderStats({modelName: 'qwen3.5-9b', tokensPerSecond: null}, 'auto').textContent).toBe('');
    });
});

describe('latestResponseStats', () => {
    const reply = (responseMetadata, extra = {}) => ({type: 'ASSISTANT', text: 'x', responseMetadata, ...extra});

    it('returns null for an empty conversation', () => {
        expect(latestResponseStats([])).toBeNull();
    });

    it('uses only the newest finished reply, preferring the routed model', () => {
        const stats = latestResponseStats([
            reply({model: 'auto', routedModel: 'old', tokensPerSecond: 10}),
            {type: 'USER', text: 'hi'},
            reply({model: 'auto', routedModel: 'qwen3.5-9b', tokensPerSecond: 55}),
            reply(null, {isStreaming: true}),
        ]);
        expect(stats).toEqual({modelName: 'qwen3.5-9b', tokensPerSecond: 55});
    });

    it('does not show an earlier reply\'s speed for a newest reply that has none', () => {
        expect(latestResponseStats([
            reply({model: 'auto', routedModel: 'qwen3.5-9b', tokensPerSecond: 55}),
            {type: 'USER', text: 'move it to done'},
            reply(null),
        ])).toBeNull();
    });

    it('falls back to model when no routed model was reported', () => {
        expect(latestResponseStats([reply({model: 'large', tokensPerSecond: 'x'})]))
            .toEqual({modelName: 'large', tokensPerSecond: null});
    });
});

describe('latestResponseKey', () => {
    it('picks the newest assistant reply, streaming or not', () => {
        expect(latestResponseKey([
            {type: 'ASSISTANT', _key: 'a'},
            {type: 'USER', _key: 'u'},
            {type: 'ASSISTANT', _key: 'b', isStreaming: true},
            {type: 'SYSTEM', _key: 's'},
        ])).toBe('b');
    });

    it('returns null when there is no reply', () => {
        expect(latestResponseKey([{type: 'USER', _key: 'u'}])).toBeNull();
    });
});

describe('formatElapsed', () => {
    it('shows tenths of a second under a minute, floored', () => {
        expect(formatElapsed(0)).toBe('0.0s');
        expect(formatElapsed(59_990)).toBe('59.9s');
    });

    it('switches to minutes and seconds from a minute on', () => {
        expect(formatElapsed(60_000)).toBe('1m 00s');
        expect(formatElapsed(125_400)).toBe('2m 05s');
    });
});
