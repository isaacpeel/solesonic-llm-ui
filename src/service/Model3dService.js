import apiClient from '../client/ApiClient.js';
import config from '../properties/ApplicationProperties';

export const MODEL_3D_QUEUED = 'queued';
export const MODEL_3D_IN_PROGRESS = 'in_progress';
export const MODEL_3D_COMPLETED = 'completed';
export const MODEL_3D_FAILED = 'failed';
export const MODEL_3D_PART = 'part';

export function normalizeGenerated3dModel(payload) {
    return {
        modelId: payload?.modelId ?? null,
        kind: payload?.kind ?? null,
        prompt: payload?.prompt || '',
        status: payload?.status || MODEL_3D_QUEUED,
        progress: Number.isFinite(payload?.progress) ? payload.progress : 0,
        progressMessage: payload?.progressMessage ?? null,
        errorMessage: payload?.errorMessage ?? null,
        errorCode: payload?.errorCode ?? null,
        formats: Array.isArray(payload?.formats) ? payload.formats : [],
        dimensionsMm: Array.isArray(payload?.dimensionsMm) ? payload.dimensionsMm : null,
        created: payload?.created ?? null,
    };
}

export function isModel3dPending(model) {
    return model?.status === MODEL_3D_QUEUED || model?.status === MODEL_3D_IN_PROGRESS;
}

export async function getModel3dMetadata(modelId) {
    return normalizeGenerated3dModel(await apiClient.get(`${config.models3dUri}/${modelId}/metadata`));
}

export async function fetchModel3dFile(modelId, format, signal) {
    return apiClient.getBlob(`${config.models3dUri}/${modelId}/content?format=${format}`, {signal});
}
