import apiClient from '../client/ApiClient.js';
import config from '../properties/ApplicationProperties';

export const VIDEO_QUEUED = 'queued';
export const VIDEO_IN_PROGRESS = 'in_progress';
export const VIDEO_COMPLETED = 'completed';
export const VIDEO_FAILED = 'failed';

/*
 * The API's error codes, mapped to the only text a user sees for a video that failed or could not
 * start. The API's own message is already user-safe, but these keep the copy in one place.
 */
const USER_FACING_MESSAGES = {
    INVALID_PROMPT: 'Describe the video you want before generating one.',
    INVALID_DURATION: 'That length is not available. Ask for a video between 1 and 120 seconds.',
    INVALID_REFERENCE_IMAGE: 'That image could not be animated.',
    FORBIDDEN: 'You do not have access to video generation.',
    RATE_LIMITED: 'A video is already being made. Wait for it to finish, then try again.',
    BACKEND_UNAVAILABLE: 'Video generation is unavailable right now. Please try again shortly.',
    GENERATION_FAILED: 'The video could not be generated. Please try again.',
    GENERATION_TIMEOUT: 'The video took too long to generate. Please try again.',
    INTERNAL: 'Video generation failed unexpectedly. Please try again.',
};

export function videoErrorMessage(errorCode) {
    return USER_FACING_MESSAGES[errorCode] || USER_FACING_MESSAGES.INTERNAL;
}

/**
 * A video reference as the API sends it — on a chat turn, on the side-channel `video` event, or
 * from the status endpoint. Only the reference is ever held; the clip is fetched separately.
 */
export function normalizeGeneratedVideo(payload) {
    return {
        videoId: payload?.videoId ?? payload?.id ?? null,
        userId: payload?.userId ?? null,
        username: payload?.username ?? null,
        name: payload?.name ?? null,
        chatMessageId: payload?.chatMessageId ?? null,
        prompt: payload?.prompt || '',
        revisedPrompt: payload?.revisedPrompt || null,
        status: payload?.status || VIDEO_QUEUED,
        progress: Number.isFinite(payload?.progress) ? payload.progress : 0,
        progressMessage: payload?.progressMessage ?? null,
        errorCode: payload?.errorCode ?? null,
        seconds: Number.isFinite(payload?.seconds) ? payload.seconds : null,
        size: payload?.size ?? null,
        fileSizeBytes: payload?.fileSizeBytes ?? null,
        model: payload?.model ?? null,
        referenceImageId: payload?.referenceImageId ?? null,
        referenceAttachmentId: payload?.referenceAttachmentId ?? null,
        contentType: payload?.contentType ?? null,
        thumbnailUrl: payload?.thumbnailUrl ?? null,
        thumbnailContentType: payload?.thumbnailContentType ?? null,
        created: payload?.created ?? null,
        completed: payload?.completed ?? null,
    };
}

export function isVideoPending(video) {
    return video?.status === VIDEO_QUEUED || video?.status === VIDEO_IN_PROGRESS;
}

/**
 * Roughly how long a clip takes, in whole minutes: about 80 seconds of rendering per second of
 * video (LTX-2.5 DFR in 10 s segments), plus queueing. Matches what the chat model tells the user.
 */
export function estimatedMinutes(seconds) {
    const length = Number.isFinite(seconds) ? seconds : 5;

    return Math.max(2, Math.ceil((length * 80) / 60) + 1);
}

/**
 * Starts a video outside a chat turn, such as "Animate" on a generated image. With a
 * `chatMessageId`, the video belongs under that message and survives a reload.
 */
export async function startVideo({prompt, seconds, referenceImageId, chatMessageId}) {
    const body = {
        prompt,
        ...(Number.isFinite(seconds) ? {seconds} : {}),
        ...(referenceImageId ? {referenceImageId} : {}),
        ...(chatMessageId ? {chatMessageId} : {}),
    };

    return normalizeGeneratedVideo(await apiClient.post(config.videosUri, body));
}

export async function getVideoMetadata(videoId) {
    return normalizeGeneratedVideo(await apiClient.get(`${config.videosUri}/${videoId}/metadata`));
}

export async function fetchVideoBlob(videoId, signal) {
    return apiClient.getBlob(`${config.videosUri}/${videoId}/content`, {signal});
}

export async function deleteVideo(videoId) {
    return apiClient.delete(`${config.videosUri}/${videoId}`);
}

const ADMIN_VIDEOS_URI = `${config.videosUri}/admin`;

function normalizePage(pageData) {
    return {
        ...pageData,
        content: Array.isArray(pageData?.content) ? pageData.content.map(normalizeGeneratedVideo) : [],
    };
}

export async function listVideos(page = 0, size = 20) {
    return normalizePage(await apiClient.get(`${config.videosUri}?page=${page}&size=${size}`));
}

export async function renameVideo(videoId, name) {
    return normalizeGeneratedVideo(await apiClient.patch(`${config.videosUri}/${videoId}`, {name}));
}

/*
 * Admin listing spans every user's videos. Omitting userId returns everyone's; supplying it
 * narrows to one user, as the admin image listing does.
 */
export async function listAllVideos({userId} = {}, page = 0, size = 20) {
    const queryParams = {page: String(page), size: String(size)};

    if (userId) {
        queryParams.userId = userId;
    }

    const queryString = new URLSearchParams(queryParams).toString();

    return normalizePage(await apiClient.get(`${ADMIN_VIDEOS_URI}?${queryString}`));
}

/*
 * Always revalidated: a thumbnail is fetched from the video service on first request, and an answer
 * cached before that worked must not outlive it.
 */
export async function fetchVideoThumbnailBlob(videoId, signal) {
    return apiClient.getBlob(`${config.videosUri}/${videoId}/thumbnail`, {signal, cache: 'no-cache'});
}

export async function fetchVideoThumbnailBlobAdmin(videoId, signal) {
    return apiClient.getBlob(`${ADMIN_VIDEOS_URI}/${videoId}/thumbnail`, {signal, cache: 'no-cache'});
}

export async function fetchVideoBlobAdmin(videoId, signal) {
    return apiClient.getBlob(`${ADMIN_VIDEOS_URI}/${videoId}/content`, {signal});
}

export async function renameVideoAdmin(videoId, name) {
    return normalizeGeneratedVideo(await apiClient.patch(`${ADMIN_VIDEOS_URI}/${videoId}`, {name}));
}

export async function deleteVideoAdmin(videoId) {
    return apiClient.delete(`${ADMIN_VIDEOS_URI}/${videoId}`);
}

/**
 * What to tell the user when a video could not start. The API's refusal message is user-safe, so it
 * is shown as it is; without one, the status decides.
 */
export function startErrorMessage(caughtError) {
    if (caughtError?.serverMessage) {
        return caughtError.serverMessage;
    }

    switch (caughtError?.status) {
        case 400:
            return videoErrorMessage('INVALID_PROMPT');
        case 403:
            return videoErrorMessage('FORBIDDEN');
        case 429:
            return videoErrorMessage('RATE_LIMITED');
        case 502:
        case 503:
        case 504:
            return videoErrorMessage('BACKEND_UNAVAILABLE');
        default:
            return videoErrorMessage('INTERNAL');
    }
}
