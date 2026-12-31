import apiClient from '../client/ApiClient.js';
import config from '../properties/ApplicationProperties';

export const PIPELINE_SUCCESS = 'success';

const PENDING_STATUSES = new Set(['created', 'pending', 'running', 'blocked']);

const AGENT_STATUS_LABELS = {
    created: 'Waiting',
    pending: 'Waiting',
    running: 'Deploying',
    blocked: 'Needs approval',
    success: 'Deployed',
    failure: 'Failed',
    error: 'Failed',
    killed: 'Stopped',
    canceled: 'Canceled',
    skipped: 'Skipped',
    declined: 'Declined',
};

export function normalizePipelineRun(payload) {
    return {
        pipelineRunId: payload?.pipelineRunId ?? null,
        repositoryId: payload?.repositoryId ?? null,
        name: payload?.name ?? '',
        run: payload?.run ?? null,
        status: payload?.state ?? 'pending',
        progress: Number.isFinite(payload?.progress) ? payload.progress : 0,
        progressMessage: payload?.activity ?? null,
        agents: Array.isArray(payload?.agents) ? payload.agents : [],
        stages: Array.isArray(payload?.stages) ? payload.stages : [],
        branch: payload?.branch ?? null,
        commit: payload?.commit ?? null,
        url: payload?.url ?? null,
        started: payload?.started ?? null,
        finished: payload?.finished ?? null,
        next: payload?.next ?? null,
    };
}

export function isPipelineRunPending(pipelineRun) {
    return PENDING_STATUSES.has(pipelineRun?.status);
}

export function isNextDeployWaiting(pipelineRun) {
    const next = pipelineRun?.next;
    return Boolean(next) && !next.run && !next.message;
}

export function isPipelineRunFollowed(pipelineRun) {
    return isPipelineRunPending(pipelineRun) || isNextDeployWaiting(pipelineRun);
}

export function agentStatusLabel(status) {
    return AGENT_STATUS_LABELS[status] ?? status;
}

export async function getPipelineRunMetadata(pipelineRunId) {
    const pipelineRun = normalizePipelineRun(await apiClient.get(`${config.pipelineRunsUri}/${pipelineRunId}/metadata`));

    if (!pipelineRun.pipelineRunId) {
        throw new Error(`The status of deploy run ${pipelineRunId} could not be read.`);
    }

    return pipelineRun;
}
