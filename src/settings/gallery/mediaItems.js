export const MEDIA_KINDS = {
    IMAGE: 'image',
    VIDEO: 'video',
    MODEL_3D: 'model3d'
};

export const MEDIA_NOUNS = {
    [MEDIA_KINDS.IMAGE]: 'image',
    [MEDIA_KINDS.VIDEO]: 'video',
    [MEDIA_KINDS.MODEL_3D]: '3D model'
};

export const MEDIA_FILTERS = [
    {value: 'all', label: 'All', kinds: Object.values(MEDIA_KINDS)},
    {value: 'images', label: 'Images', kinds: [MEDIA_KINDS.IMAGE]},
    {value: 'videos', label: 'Videos', kinds: [MEDIA_KINDS.VIDEO]},
    {value: 'models', label: '3D models', kinds: [MEDIA_KINDS.MODEL_3D]}
];

export const DEFAULT_MEDIA_FILTER = 'all';

export const kindsForFilter = (filterValue) => {
    return (MEDIA_FILTERS.find((mediaFilter) => mediaFilter.value === filterValue) ?? MEDIA_FILTERS[0]).kinds;
};

export const imageMediaItem = (image) => ({
    ...image,
    kind: MEDIA_KINDS.IMAGE,
    id: image.imageId,
    key: `${MEDIA_KINDS.IMAGE}:${image.imageId}`
});

export const videoMediaItem = (video) => ({
    ...video,
    kind: MEDIA_KINDS.VIDEO,
    id: video.videoId,
    key: `${MEDIA_KINDS.VIDEO}:${video.videoId}`
});

export const model3dMediaItem = (model) => ({
    ...model,
    modelKind: model.kind,
    kind: MEDIA_KINDS.MODEL_3D,
    id: model.modelId,
    key: `${MEDIA_KINDS.MODEL_3D}:${model.modelId}`
});

export const mediaLabel = (item) => {
    if (item.name) {
        return item.name;
    }

    if (item.prompt) {
        return item.prompt.length > 60 ? `${item.prompt.slice(0, 60)}…` : item.prompt;
    }

    return `Untitled ${MEDIA_NOUNS[item.kind]}`;
};

const createdTime = (item) => {
    const parsed = Date.parse(item?.created ?? '');
    return Number.isFinite(parsed) ? parsed : 0;
};

export const newestFirst = (left, right) => createdTime(right) - createdTime(left);

export const emptySource = () => ({buffer: [], nextPage: 0, totalPages: null});

export const isSourceExhausted = (source) => source.totalPages !== null && source.nextPage >= source.totalPages;

export const sourceNeedsPage = (source) => source.buffer.length === 0 && !isSourceExhausted(source);

export const withPage = (source, pageItems, totalPages) => ({
    buffer: [...source.buffer, ...pageItems].sort(newestFirst),
    nextPage: source.nextPage + 1,
    totalPages
});

/*
 * Each source is listed newest first, so anything a source has not yet sent is older than its
 * last buffered item. An item is safe to show once it is at least as new as the last buffered
 * item of every source that still has pages to come.
 */
export const takeMerged = (sources) => {
    const pendingSources = Object.values(sources).filter((source) => !isSourceExhausted(source));

    if (pendingSources.some((source) => source.buffer.length === 0)) {
        return {emitted: [], sources};
    }

    const watermark = pendingSources.length === 0
        ? -Infinity
        : Math.max(...pendingSources.map((source) => createdTime(source.buffer.at(-1))));

    const emitted = [];
    const remainingSources = {};

    Object.entries(sources).forEach(([kind, source]) => {
        const ready = source.buffer.filter((item) => createdTime(item) >= watermark);
        const waiting = source.buffer.filter((item) => createdTime(item) < watermark);

        emitted.push(...ready);
        remainingSources[kind] = {...source, buffer: waiting};
    });

    return {emitted: emitted.sort(newestFirst), sources: remainingSources};
};

export const hasMoreMedia = (sources) => {
    return Object.values(sources).some((source) => source.buffer.length > 0 || !isSourceExhausted(source));
};
