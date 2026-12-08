import generatedImageService from "../../service/GeneratedImageService.js";
import {deleteVideo, deleteVideoAdmin, renameVideo, renameVideoAdmin} from "../../service/VideoGenerationService.js";
import {imageMediaItem, MEDIA_KINDS, videoMediaItem} from "./mediaItems.js";

export const renameMedia = async (item, name, admin) => {
    if (item.kind === MEDIA_KINDS.VIDEO) {
        const updatedVideo = admin ? await renameVideoAdmin(item.id, name) : await renameVideo(item.id, name);
        return videoMediaItem({...item, ...updatedVideo});
    }

    const updatedImage = admin
        ? await generatedImageService.renameImageAdmin(item.id, name)
        : await generatedImageService.renameImage(item.id, name);

    return imageMediaItem({...item, ...updatedImage});
};

export const deleteMedia = async (item, admin) => {
    if (item.kind === MEDIA_KINDS.VIDEO) {
        return admin ? deleteVideoAdmin(item.id) : deleteVideo(item.id);
    }

    return admin ? generatedImageService.deleteImageAdmin(item.id) : generatedImageService.deleteImage(item.id);
};

const downloadSlug = (item) => (item.name || item.prompt || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);

const EXTENSIONS = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/webp": "webp",
    "image/gif": "gif",
    "video/mp4": "mp4",
    "video/webm": "webm",
    "video/quicktime": "mov"
};

export const extensionFor = (item) => {
    return EXTENSIONS[item.contentType] ?? (item.kind === MEDIA_KINDS.VIDEO ? "mp4" : "png");
};

export const downloadFileName = (item) => {
    const extension = extensionFor(item);
    const slug = downloadSlug(item);
    const idSuffix = (item.id || "").slice(0, 8);

    return `${slug || `generated-${item.kind}`}-${idSuffix}.${extension}`;
};
