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
        userId: payload?.userId ?? null,
        username: payload?.username ?? null,
        name: payload?.name ?? null,
        chatId: payload?.chatId ?? null,
        kind: payload?.kind ?? null,
        edited: payload?.edited === true,
        prompt: payload?.prompt || '',
        status: payload?.status || MODEL_3D_QUEUED,
        progress: Number.isFinite(payload?.progress) ? payload.progress : 0,
        progressMessage: payload?.progressMessage ?? null,
        errorMessage: payload?.errorMessage ?? null,
        errorCode: payload?.errorCode ?? null,
        formats: Array.isArray(payload?.formats) ? payload.formats : [],
        dimensionsMm: Array.isArray(payload?.dimensionsMm) ? payload.dimensionsMm : null,
        notes: Array.isArray(payload?.notes) ? payload.notes : [],
        created: payload?.created ?? null,
    };
}

export function model3dMadeAs(kind, edited) {
    if (edited) {
        return 'Change to a 3D model';
    }

    return kind === MODEL_3D_PART ? 'CAD part' : 'Sculpt from a picture';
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

const ADMIN_MODELS_3D_URI = `${config.models3dUri}/admin`;

function normalizePage(pageData) {
    return {
        ...pageData,
        content: Array.isArray(pageData?.content) ? pageData.content.map(normalizeGenerated3dModel) : [],
    };
}

export async function listModels3d(page = 0, size = 20) {
    return normalizePage(await apiClient.get(`${config.models3dUri}?page=${page}&size=${size}`));
}

export async function renameModel3d(modelId, name) {
    return normalizeGenerated3dModel(await apiClient.patch(`${config.models3dUri}/${modelId}`, {name}));
}

export async function deleteModel3d(modelId) {
    return apiClient.delete(`${config.models3dUri}/${modelId}`);
}

export async function listAllModels3d({userId} = {}, page = 0, size = 20) {
    const queryParams = new URLSearchParams({page: String(page), size: String(size), ...(userId ? {userId} : {})});

    return normalizePage(await apiClient.get(`${ADMIN_MODELS_3D_URI}?${queryParams}`));
}

export async function fetchModel3dFileAdmin(modelId, format, signal) {
    return apiClient.getBlob(`${ADMIN_MODELS_3D_URI}/${modelId}/content?format=${format}`, {signal});
}

export async function fetchModel3dThumbnail(modelId, signal) {
    return apiClient.getBlob(`${config.models3dUri}/${modelId}/thumbnail`, {signal});
}

export async function fetchModel3dThumbnailAdmin(modelId, signal) {
    return apiClient.getBlob(`${ADMIN_MODELS_3D_URI}/${modelId}/thumbnail`, {signal});
}

export async function renameModel3dAdmin(modelId, name) {
    return normalizeGenerated3dModel(await apiClient.patch(`${ADMIN_MODELS_3D_URI}/${modelId}`, {name}));
}

export async function deleteModel3dAdmin(modelId) {
    return apiClient.delete(`${ADMIN_MODELS_3D_URI}/${modelId}`);
}
