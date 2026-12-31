import {describe, it, expect, vi, beforeEach, afterEach} from 'vitest';
import {act, render, renderHook, screen} from '@testing-library/react';

vi.mock('../../src/service/PipelineRunService.js', async (importOriginal) => {
    const actual = await importOriginal();
    return {...actual, getPipelineRunMetadata: vi.fn()};
});

import PipelineRun from '../../src/pipeline/PipelineRun.jsx';
import {getPipelineRunMetadata, normalizePipelineRun} from '../../src/service/PipelineRunService.js';
import ChatCard from '../../src/chat/message/ChatCard.jsx';
import {hasSettledTurn} from '../../src/hooks/useStreamRecovery.js';
import useChatHistoryMutations from '../../src/hooks/useChatHistoryMutations.js';
import {AI, USER} from '../../src/chat/message/ChatMessage.jsx';
import chatService, {CUSTOM_PIPELINE, RUN_FINISHED} from '../../src/service/ChatService.js';

const run = (values) => normalizePipelineRun({
    pipelineRunId: 'p1', repositoryId: 1, name: 'solesonic-agents', run: 19, state: 'running', progress: 40, activity: 'Testing',
    agents: [{name: 'nba-agent', state: 'running'}], branch: 'main', commit: '0123456789abcdef', url: 'https://ci.test/1',
    ...values,
});

const at = (iso) => new Date(iso).toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'});

const facts = () => Object.fromEntries(Array.from(document.querySelectorAll('.pipeline-run-facts > div'))
    .map((fact) => [fact.querySelector('dt').textContent, fact.querySelector('dd').textContent]));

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
        expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('40');
        expect(screen.queryByRole('list')).toBeNull();
        expect(screen.getByRole('link', {name: 'Open in Woodpecker'}).getAttribute('href')).toBe('https://ci.test/1');
    });

    it('holds everything about the run', () => {
        render(<PipelineRun pipelineRun={run({started: '2026-12-30T12:00:00Z'})}/>);

        expect(facts()).toEqual({
            Branch: 'main', Commit: '0123456', Started: `${at('2026-12-30T12:00:00Z')} · 3 min ago`,
        });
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
        expect(screen.getByRole('status').textContent).toBe('Deployed nba-agentFinished100%');
        expect(facts().Finished).toBe(`${at('2026-12-30T12:04:00Z')} · took 4 min`);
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

        expect(screen.getByRole('alert').textContent).toBe(`${title}Stopped while testing`);
        expect(screen.queryByRole('progressbar')).toBeNull();
    });

    const stage = (name, state, values) => ({name, state, done: state === 'success' ? 1 : 0, total: 1, startedAt: null, finishedAt: null, ...values});
    const stageTexts = () => Array.from(document.querySelectorAll('.pipeline-stage')).map((item) => item.textContent);
    const phases = () => Array.from(document.querySelectorAll('.pipeline-stages-segment')).map((segment) => segment.dataset.phase);

    it('shows every stage with its state and time, and a segment of the bar for each', () => {
        render(<PipelineRun pipelineRun={run({stages: [
            stage('git', 'success', {startedAt: '2026-12-30T12:00:00Z', finishedAt: '2026-12-30T12:00:04Z'}),
            stage('build', 'success', {startedAt: '2026-12-30T12:00:04Z', finishedAt: '2026-12-30T12:01:34Z'}),
            stage('test', 'running', {startedAt: '2026-12-30T12:02:20Z', done: 1, total: 3}),
            stage('deploy', 'pending'),
        ]})}/>);

        expect(stageTexts()).toEqual(['CloneDone · 4s', 'BuildDone · 1m 30s', 'Test1 of 3 · 40s', 'DeployWaiting']);
        expect(phases()).toEqual(['done', 'done', 'running', 'waiting']);
        expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('40');
        expect(document.querySelector('[aria-current="step"]').textContent).toContain('Test');
    });

    it('keeps the stages of a failed run, to show where it stopped', () => {
        render(<PipelineRun pipelineRun={run({state: 'failure', stages: [
            stage('build', 'success'), stage('test', 'failure'), stage('deploy', 'skipped'), stage('verify', 'pending')]})}/>);

        expect(screen.getByRole('alert').textContent).toBe('The deploy of nba-agent failedStopped while testing');
        expect(stageTexts()).toEqual(['BuildDone', 'TestFailed', 'DeployNot run', 'VerifyNot run']);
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

    it('shows the card above any text, and nothing but the card without text', () => {
        const {container, rerender} = render(<ChatCard message={{type: AI, text: 'Run 19 is going well.', pipelineRuns: [run()]}}/>);
        const [card, text] = ['.pipeline-run', '.markdown-body'].map((selector) => container.querySelector(selector));
        expect(card.compareDocumentPosition(text) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

        rerender(<ChatCard message={{type: AI, text: '', pipelineRuns: [run()]}}/>);
        expect(container.querySelector('.markdown-body')).toBeNull();
        expect(screen.queryByText('Thinking')).toBeNull();
    });

    describe('with a deploy approved to follow', () => {
        const next = {id: 5, name: 'solesonic-llm-ui', run: null, message: null, pipelineRunId: null};
        const api = (values) => run({name: 'solesonic-llm-api', agents: null, next, ...values});
        const cards = () => Array.from(document.querySelectorAll('.pipeline-run-status-title')).map((title) => title.textContent);
        const show = (pipelineRuns) => render(<ChatCard message={{type: AI, text: '', pipelineRuns}}/>);

        beforeEach(() => {
            vi.useFakeTimers();
            vi.clearAllMocks();
        });

        afterEach(() => vi.useRealTimers());

        it('keeps asking after the run has ended until the next one starts, then shows its card', async () => {
            getPipelineRunMetadata
                .mockResolvedValueOnce(api({state: 'success'}))
                .mockResolvedValueOnce(api({state: 'success', next: {...next, run: 35, pipelineRunId: 'p2'}}))
                .mockResolvedValueOnce(run({pipelineRunId: 'p2', name: 'solesonic-llm-ui', agents: null, state: 'success'}));
            show([api()]);
            expect(screen.getByText('Next: solesonic-llm-ui')).toBeTruthy();

            await act(() => vi.advanceTimersByTimeAsync(2000));
            expect(cards()).toEqual(['Deployed solesonic-llm-api']);

            await act(() => vi.advanceTimersByTimeAsync(2000));
            expect(cards()).toEqual(['Deployed solesonic-llm-api', 'Deploying solesonic-llm-ui…']);
            expect(screen.queryByText('Next: solesonic-llm-ui')).toBeNull();

            await act(() => vi.advanceTimersByTimeAsync(20000));
            expect(cards()).toEqual(['Deployed solesonic-llm-api', 'Deployed solesonic-llm-ui']);
            expect(getPipelineRunMetadata.mock.calls).toEqual([['p1'], ['p1'], ['p2']]);
        });

        it('shows a started one once when the chat already has its card', () => {
            show([api({state: 'success', next: {...next, run: 35, pipelineRunId: 'p2'}}),
                run({pipelineRunId: 'p2', name: 'solesonic-llm-ui', agents: null, state: 'success'})]);

            expect(cards()).toEqual(['Deployed solesonic-llm-api', 'Deployed solesonic-llm-ui']);
        });

        it('says why it was not started and stops asking', async () => {
            show([api({state: 'failure', next: {...next, message: "solesonic-llm-ui wasn't started."}})]);

            expect(screen.getByText("solesonic-llm-ui wasn't started.")).toBeTruthy();
            await act(() => vi.advanceTimersByTimeAsync(20000));
            expect(getPipelineRunMetadata).not.toHaveBeenCalled();
        });
    });

    it('counts a reply that is only a card as an answer', () => {
        const chat = (pipelineRuns) => ({chatMessages: [{id: 'u1', messageType: USER, message: 'deploy'}, {messageType: AI, message: '', pipelineRuns}]});

        expect(hasSettledTurn(chat([payload]), 'u1')).toBe(true);
        expect(hasSettledTurn(chat([]), 'u1')).toBe(false);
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
