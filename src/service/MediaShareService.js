import apiClient from '../client/ApiClient.js';
import config from '../properties/ApplicationProperties.jsx';

export const MEDIA_SHARE_KINDS = Object.freeze({
    IMAGE: 'IMAGE',
    VIDEO: 'VIDEO',
});

const UNKNOWN_USER_MESSAGE = 'No user with that username.';

export const SHARED_MEDIA_PATH = '/shared/media';

export function shareLink(shareId) {
    return `${window.location.origin}${SHARED_MEDIA_PATH}/${shareId}`;
}

export function describeShareError(caughtError) {
    if (caughtError?.status === 404 && caughtError?.serverMessage === UNKNOWN_USER_MESSAGE) {
        return UNKNOWN_USER_MESSAGE;
    }

    if (caughtError?.status === 409) {
        return 'Only a finished video can be shared.';
    }

    return 'Could not create the link. Please try again.';
}

const mediaShareService = {
    share: async ({kind, mediaId, username}) => apiClient.post(config.mediaSharesUri, {kind, mediaId, username}),

    get: async (shareId, {signal} = {}) => apiClient.get(`${config.mediaSharesUri}/${shareId}`, signal ? {signal} : undefined),

    fetchContentBlob: async (shareId, signal) => apiClient.getBlob(`${config.mediaSharesUri}/${shareId}/content`, {signal}),

    fetchThumbnailBlob: async (shareId, signal) => apiClient.getBlob(`${config.mediaSharesUri}/${shareId}/thumbnail`, {signal}),
};

export default mediaShareService;
