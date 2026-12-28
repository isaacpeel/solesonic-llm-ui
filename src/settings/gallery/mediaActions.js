import generatedImageService from "../../service/GeneratedImageService.js";
import {deleteVideo, deleteVideoAdmin, renameVideo, renameVideoAdmin} from "../../service/VideoGenerationService.js";
import {deleteModel3d, deleteModel3dAdmin, renameModel3d, renameModel3dAdmin} from "../../service/Model3dService.js";
import {imageMediaItem, MEDIA_KINDS, model3dMediaItem, videoMediaItem} from "./mediaItems.js";

export const renameMedia = async (item, name, admin) => {
    if (item.kind === MEDIA_KINDS.VIDEO) {
        const updatedVideo = admin ? await renameVideoAdmin(item.id, name) : await renameVideo(item.id, name);
        return videoMediaItem({...item, ...updatedVideo});
    }

    if (item.kind === MEDIA_KINDS.MODEL_3D) {
        const updatedModel = admin ? await renameModel3dAdmin(item.id, name) : await renameModel3d(item.id, name);
        return model3dMediaItem({...item, ...updatedModel});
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

    if (item.kind === MEDIA_KINDS.MODEL_3D) {
        return admin ? deleteModel3dAdmin(item.id) : deleteModel3d(item.id);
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
