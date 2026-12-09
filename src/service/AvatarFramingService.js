import log from 'loglevel';
import attachmentService from './AttachmentService.js';
import imageGenerationService, {ImageGenerationError, INTERNAL} from './ImageGenerationService.js';
import generatedImageService from './GeneratedImageService.js';
import userAvatarService from './UserAvatarService.js';
import {croppedImageFromFile, dataUrlFromFile, framingInOriginal, paddedSquareFromFile} from '../util/avatarImage.js';

export const POLISH_PROMPT = 'Keep this exact framing and the same person. Turn it into a clean, professional profile '
    + 'photo: simplify a distracting background and even out the lighting. Do not change the face, expression, hair, '
    + 'glasses or clothing, and do not move, crop or resize the person.';

const CROP_SHARE_OF_AI = 30;
const AI_RENDER_START = 35;
const AI_RENDER_END = 98;

const report = (onProgress, percent, message) => onProgress?.({percent: Math.round(percent), message});

const throwIfAborted = (signal) => {
    if (signal?.aborted) {
        throw new DOMException('The framing was cancelled', 'AbortError');
    }
};

const quietly = async (description, action) => {
    try {
        await action();
    } catch (caughtError) {
        log.warn(`[AvatarFramingService] Could not ${description}:`, caughtError);
    }
};

const crop = async (file, {signal, onProgress, start = 0, end = 100} = {}) => {
    const scaled = (percent) => start + ((end - start) * percent) / 100;

    report(onProgress, scaled(5), 'Preparing your photo');
    const padded = await paddedSquareFromFile(file);
    const imageDataUrl = await dataUrlFromFile(padded.file);
    throwIfAborted(signal);

    report(onProgress, scaled(20), 'Finding your face');
    const paddedFace = await userAvatarService.frame(imageDataUrl, {signal});
    throwIfAborted(signal);

    report(onProgress, scaled(90), 'Cropping');
    const croppedFile = await croppedImageFromFile(file, framingInOriginal(paddedFace, padded.layout));
    report(onProgress, scaled(100), 'Cropped');

    return croppedFile;
};

const cropWithAi = async (file, {signal, onProgress} = {}) => {
    const croppedFile = await crop(file, {signal, onProgress, start: 0, end: CROP_SHARE_OF_AI});
    throwIfAborted(signal);

    report(onProgress, CROP_SHARE_OF_AI + 2, 'Sending the photo to the image editor');
    const stagedAttachment = await attachmentService.stageAttachment(croppedFile);

    let generatedImage = null;
    let generationFailure = null;

    try {
        await imageGenerationService.generateImageStream(POLISH_PROMPT, {
            signal,
            referenceAttachmentIds: [stagedAttachment.id],
            onEvent: (event) => imageGenerationService.handleGenerationEvent(event, {
                prompt: POLISH_PROMPT,
                onProgress: ({percent, message}) => {
                    const renderPercent = typeof percent === 'number'
                        ? AI_RENDER_START + ((AI_RENDER_END - AI_RENDER_START) * percent) / 100
                        : AI_RENDER_START;

                    report(onProgress, renderPercent, message || 'Editing the photo');
                },
                onComplete: (completedImage) => {
                    generatedImage = completedImage;
                },
                onFailure: (failure) => {
                    generationFailure = failure;
                },
            }),
        });
    } finally {
        await quietly('delete the staged photo', () => attachmentService.deleteAttachment(stagedAttachment.id));
    }

    if (generationFailure) {
        throw generationFailure;
    }

    if (!generatedImage?.imageId) {
        throw new ImageGenerationError(INTERNAL);
    }

    try {
        report(onProgress, 99, 'Downloading the result');
        const imageBlob = await imageGenerationService.fetchGeneratedImageBlob(generatedImage.imageId);

        return new File([imageBlob], 'avatar-edited.png', {type: imageBlob.type || 'image/png'});
    } finally {
        await quietly('delete the edited image from the gallery',
            () => generatedImageService.deleteImage(generatedImage.imageId));
    }
};

const avatarFramingService = {crop, cropWithAi};

export default avatarFramingService;
