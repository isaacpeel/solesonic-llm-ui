import PipelineRun from './PipelineRun.jsx';

const STAGE_NAMES = ['git', 'checkout', 'build', 'test', 'deploy'];
const SECONDS = [4, 2, 96, 41, 18];
const STARTED = Date.now() - 125000;

function stagesOf(states, total = 1, done = 0) {
    let start = STARTED;

    return STAGE_NAMES.map((name, index) => {
        const state = states[index];
        const startedAt = new Date(start).toISOString();
        start += SECONDS[index] * 1000;
        const ended = state === 'success' || state === 'failure';

        return {
            name, state, total,
            done: ended ? total : state === 'running' ? done : 0,
            startedAt: ended || state === 'running' ? startedAt : null,
            finishedAt: ended ? new Date(start).toISOString() : null,
        };
    });
}

const run = (values) => ({
    pipelineRunId: null, name: 'solesonic-llm-ui', run: 42, status: 'running', progress: 60, progressMessage: 'Testing',
    agents: [], branch: '2.1.1', commit: '0123456789abcdef', url: 'https://ci.example.com/repos/5/pipeline/42',
    started: new Date(STARTED).toISOString(), finished: null, ...values,
});

export default {
    title: 'Pipeline/PipelineRun',
    component: PipelineRun,
};

export const Running = {
    args: {pipelineRun: run({pipelineRunId: 'running', stages: stagesOf(['success', 'success', 'success', 'running', 'pending'])})},
};

export const SeveralAgents = {
    args: {
        pipelineRun: run({
            pipelineRunId: 'agents', name: 'solesonic-agents', branch: 'main', progress: 53, progressMessage: 'Building log-agent',
            agents: [{name: 'nba-agent', state: 'success'}, {name: 'log-agent', state: 'running'}, {name: 'tv-agent', state: 'pending'}],
            stages: stagesOf(['success', 'success', 'running', 'running', 'running'], 3, 1),
        }),
    },
};

export const Succeeded = {
    args: {
        pipelineRun: run({
            pipelineRunId: 'succeeded', status: 'success', progress: 100, progressMessage: null, finished: new Date().toISOString(),
            stages: stagesOf(['success', 'success', 'success', 'success', 'success']),
        }),
    },
};

export const Failed = {
    args: {
        pipelineRun: run({
            pipelineRunId: 'failed', status: 'failure', finished: new Date().toISOString(),
            stages: stagesOf(['success', 'success', 'success', 'failure', 'skipped']),
        }),
    },
};

export const WithNextDeploy = {
    args: {
        pipelineRun: run({
            pipelineRunId: 'followed', name: 'solesonic-llm-api', next: {id: 5, name: 'solesonic-llm-ui'},
            stages: stagesOf(['success', 'success', 'success', 'running', 'pending']),
        }),
    },
};

export const WaitingToStart = {
    args: {pipelineRun: run({pipelineRunId: 'waiting', status: 'pending', progress: 0, progressMessage: null, stages: []})},
};
