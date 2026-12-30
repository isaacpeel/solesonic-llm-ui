import {describe, it, expect, vi, beforeEach, afterEach} from 'vitest';
import {renderHook, act} from '@testing-library/react';

vi.mock('../../src/service/SlashCommandService.js', () => ({
    default: {
        fetchCommands: vi.fn(),
    },
}));

import useSlashCommands from '../../src/hooks/useSlashCommands.js';
import slashCommandService from '../../src/service/SlashCommandService.js';

function createHook(initialInputValue = '', providedSetInputValue) {
    const setInputValue = providedSetInputValue || vi.fn();
    let currentInputValue = initialInputValue;

    const {result, rerender} = renderHook(
        ({inputValue}) => useSlashCommands({inputValue, setInputValue}),
        {initialProps: {inputValue: currentInputValue}}
    );

    const setInputAndRerender = (nextInputValue) => {
        currentInputValue = nextInputValue;
        rerender({inputValue: currentInputValue});
    };

    return {result, setInputValue, setInputAndRerender};
}

async function waitForDebounce() {
    act(() => {
        vi.advanceTimersByTime(250);
    });

    await act(async () => {
        await Promise.resolve();
    });
}

describe('useSlashCommands', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        slashCommandService.fetchCommands.mockResolvedValue([]);
    });

    afterEach(() => {
        vi.runOnlyPendingTimers();
        vi.useRealTimers();
        vi.clearAllMocks();
    });

    it('leaves out the command behind the Analyze button', async () => {
        slashCommandService.fetchCommands.mockResolvedValue([{command: 'logs', name: 'logs'}, {command: 'ask', name: 'ask'}]);
        const {result, setInputAndRerender} = createHook('');

        setInputAndRerender('/a');
        await waitForDebounce();

        expect(result.current.commandCandidates.map(({command}) => command)).toEqual(['ask']);
    });

    it('clears commandCandidates when input does not start with /', () => {
        const {result} = createHook('hello');

        expect(result.current.commandCandidates).toEqual([]);
    });

    it('Fetches commands when input starts with /', async () => {
        const commandResults = [{commands: 'agile', name: 'agile', description: 'desc'}];
        slashCommandService.fetchCommands.mockResolvedValueOnce(commandResults);

        createHook('/ag');
        await waitForDebounce();

        expect(slashCommandService.fetchCommands).toHaveBeenCalledWith('ag');
    });

    it('Debounce', async () => {
        const commandResults = [{commands: 'agile', name: 'agile', description: 'desc'}];
        slashCommandService.fetchCommands.mockResolvedValue(commandResults);

        const {setInputAndRerender} = createHook('/a');

        setInputAndRerender('/ag');
        setInputAndRerender('/agi');

        await waitForDebounce();

        expect(slashCommandService.fetchCommands).toHaveBeenCalledTimes(1);
        expect(slashCommandService.fetchCommands).toHaveBeenCalledWith('agi');
    });

    it('reads candidates from a supplied catalogue instead of the private one', async () => {
        const sharedCommands = [{command: 'web_search', name: 'web_search', description: 'search'}];
        const fetchCommands = vi.fn().mockResolvedValue(sharedCommands);

        const {result} = renderHook(
            ({inputValue}) => useSlashCommands({inputValue, setInputValue: vi.fn(), fetchCommands}),
            {initialProps: {inputValue: '/we'}},
        );
        await waitForDebounce();

        expect(fetchCommands).toHaveBeenCalledWith('we');
        expect(slashCommandService.fetchCommands).not.toHaveBeenCalled();
        expect(result.current.commandCandidates).toEqual(sharedCommands);
    });
});
