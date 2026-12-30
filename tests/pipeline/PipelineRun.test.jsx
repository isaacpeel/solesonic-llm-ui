import {describe, it, expect, vi, beforeEach, afterEach} from 'vitest';
import {act, render, renderHook, screen} from '@testing-library/react';

vi.mock('../../src/service/PipelineRunService.js', async (importOriginal) => {
    const actual = await importOriginal();
    return {...actual, getPipelineRunMetadata: vi.fn()};
});

vi.mock('../../src/context/useFeatureFlags.jsx', () => ({useFeatureFlags: () => ({mediaDetails: true})}));

import PipelineRun from '../../src/pipeline/PipelineRun.jsx';
import {getPipelineRunMetadata, normalizePipelineRun} from '../../src/service/PipelineRunService.js';
import useChatHistoryMutations from '../../src/hooks/useChatHistoryMutations.js';
import {AI, USER} from '../../src/chat/message/ChatMessage.jsx';
import chatService, {CUSTOM_PIPELINE, RUN_FINISHED} from '../../src/service/ChatService.js';

const run = (values) => normalizePipelineRun({
    pipelineRunId: 'p1', name: 'solesonic-agents', run: 19, state: 'running', progress: 40, activity: 'Testing',
    agents: [{name: 'nba-agent', state: 'running'}], branch: 'main', commit: '0123456789abcdef', url: 'https://ci.test/1',
    ...values,
});

describe('PipelineRun', () => {
    beforeEach(() => {
        vi.useFakeTimers({now: Date.parse('2026-12-30T12:03:00Z')});
        vi.clearAllMocks();
    });

    afterEach(() => vi.useRealTimers());

    it('shows what is being deployed and how far it is', () => {
        render(<PipelineRun pipelineRun={run({started: '2026-12-30T12:00:00Z'})}/>);

        const status = screen.getByRole('status').textContent;
        expect(status).toContain('Deploying nba-agent…');
        expect(status).toContain('Testing');
        expect(status).toContain('Run 19 · started 3 min ago');
        expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('40');
        expect(screen.queryByRole('list')).toBeNull();
        expect(screen.getByRole('link', {name: 'Open in Woodpecker'}).getAttribute('href')).toBe('https://ci.test/1');
    });

    it('follows the run until it ends, then stops asking', async () => {
        getPipelineRunMetadata
            .mockResolvedValueOnce(run({progress: 80, activity: 'Deploying'}))
            .mockRejectedValueOnce(new Error('restarting'))
            .mockResolvedValueOnce(run({state: 'success', progress: 100, activity: null,
                started: '2026-12-30T12:00:00Z', finished: '2026-12-30T12:04:00Z'}));

        render(<PipelineRun pipelineRun={run()}/>);

        await act(() => vi.advanceTimersByTimeAsync(2000));
        expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('80');

        await act(() => vi.advanceTimersByTimeAsync(2000));
        expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('80');

        await act(() => vi.advanceTimersByTimeAsync(2000));
        const finishedAt = new Date('2026-12-30T12:04:00Z').toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'});
        expect(screen.getByRole('status').textContent).toBe(`Deployed nba-agentFinished100%Run 19 · took 4 min · finished ${finishedAt}`);
        expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('100');

        await act(() => vi.advanceTimersByTimeAsync(20000));
        expect(getPipelineRunMetadata).toHaveBeenCalledTimes(3);
    });

    it('lists every agent with its own state', () => {
        render(<PipelineRun pipelineRun={run({agents: [
            {name: 'nba-agent', state: 'success'}, {name: 'log-agent', state: 'running'}, {name: 'tv-agent', state: 'pending'}]})}/>);

        expect(screen.getByRole('status').textContent).toContain('Deploying 3 agents…');
        expect(screen.getAllByRole('listitem').map((item) => item.textContent))
            .toEqual(['nba-agentDeployed', 'log-agentDeploying', 'tv-agentWaiting']);
    });

    it.each([
        ['failure', 'The deploy of nba-agent failed'],
        ['error', 'The deploy of nba-agent failed'],
        ['killed', 'The deploy of nba-agent was stopped'],
        ['canceled', 'The deploy of nba-agent was stopped'],
        ['declined', 'The deploy of nba-agent was declined'],
        ['skipped', 'The deploy of nba-agent was skipped'],
    ])('says how a run ended: %s', (state, title) => {
        render(<PipelineRun pipelineRun={run({state})}/>);

        expect(screen.getByRole('alert').textContent).toBe(`${title}Stopped while testing · Run 19`);
        expect(screen.queryByRole('progressbar')).toBeNull();
    });

    it('names the pipeline when it has no agents', () => {
        render(<PipelineRun pipelineRun={run({name: 'solesonic-llm-api', agents: null, state: 'pending', activity: null})}/>);

        expect(screen.getByRole('status').textContent).toContain('Deploying solesonic-llm-api…Waiting to start');
    });
});

describe('getPipelineRunMetadata', () => {
    it('refuses an answer that is not a run, so the card keeps what it had', async () => {
        const {default: apiClient} = await import('../../src/client/ApiClient.js');
        const {getPipelineRunMetadata: actual} = await vi.importActual('../../src/service/PipelineRunService.js');
        const get = vi.spyOn(apiClient, 'get');

        get.mockResolvedValueOnce({message: {message: "I've encountered an unknown exception."}});
        await expect(actual('p1')).rejects.toThrow('p1');

        get.mockResolvedValueOnce({pipelineRunId: 'p1', state: 'success'});
        expect((await actual('p1')).status).toBe('success');
    });
});

describe('deploy runs in a chat', () => {
    const payload = {pipelineRunId: 'p1', run: 19, state: 'running'};

    it('routes the AG-UI event and the finished turn', () => {
        const attachPipelineRuns = vi.fn();
        const expected = [expect.objectContaining({pipelineRunId: 'p1', status: 'running'})];

        chatService.handleStreamChunk({event: 'CUSTOM', data: JSON.stringify({name: CUSTOM_PIPELINE, value: payload})}, {attachPipelineRuns});
        expect(attachPipelineRuns).toHaveBeenLastCalledWith(expected);

        chatService.handleStreamChunk({event: RUN_FINISHED, data: JSON.stringify({result: {message: {pipelineRuns: [payload]}}})}, {
            attachPipelineRuns, ensureChatIdFromResponse: vi.fn(), finalizeLastAIMessage: vi.fn(),
            setActiveElicitation: vi.fn(), setElicitationSubmitting: vi.fn()});
        expect(attachPipelineRuns).toHaveBeenCalledTimes(2);
        expect(attachPipelineRuns).toHaveBeenLastCalledWith(expected);
    });

    it('updates a known run where it is instead of adding a second card', () => {
        const setChatHistory = vi.fn();
        const {result} = renderHook(() => useChatHistoryMutations({setChatHistory, setChatId: vi.fn(), adoptedChatIdRef: {current: null}}));
        const apply = (history) => setChatHistory.mock.calls.at(-1)[0](history);

        result.current.upsertPipelineRuns([run()]);
        const started = apply([{type: USER, text: 'deploy nba'}, {type: AI, text: 'Started.'}]);
        result.current.upsertPipelineRuns([run({state: 'success'})]);
        const finished = apply([...started, {type: AI, text: 'It is done.'}]);

        expect(finished[1].pipelineRuns).toHaveLength(1);
        expect(finished[1].pipelineRuns[0].status).toBe('success');
        expect(finished[2].pipelineRuns).toBeUndefined();
    });
});
