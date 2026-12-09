import {describe, it, expect, afterEach, vi} from 'vitest';

vi.mock('../../src/util/avatarImage.js', async (importOriginal) => ({
    ...(await importOriginal()),
    paddedSquareFromFile: vi.fn(),
    dataUrlFromFile: vi.fn(),
    croppedImageFromFile: vi.fn(),
}));

vi.mock('../../src/service/UserAvatarService.js', () => ({
    default: {frame: vi.fn()},
}));

vi.mock('../../src/service/AttachmentService.js', () => ({
    default: {stageAttachment: vi.fn(), deleteAttachment: vi.fn()},
}));

vi.mock('../../src/service/GeneratedImageService.js', () => ({
    default: {deleteImage: vi.fn()},
}));

vi.mock('../../src/service/ImageGenerationService.js', async (importOriginal) => {
    const original = await importOriginal();

    return {
        ...original,
        default: {
            ...original.default,
            generateImageStream: vi.fn(),
            fetchGeneratedImageBlob: vi.fn(),
        },
    };
});

import {croppedImageFromFile, dataUrlFromFile, paddedLayout, paddedSquareFromFile} from '../../src/util/avatarImage.js';
import userAvatarService from '../../src/service/UserAvatarService.js';
import attachmentService from '../../src/service/AttachmentService.js';
import generatedImageService from '../../src/service/GeneratedImageService.js';
import imageGenerationService, {ImageGenerationError, GENERATION_TIMEOUT} from '../../src/service/ImageGenerationService.js';
import avatarFramingService, {POLISH_PROMPT} from '../../src/service/AvatarFramingService.js';

const PHOTO = {name: 'me.png', type: 'image/png'};
const PADDED = {name: 'avatar-framing.jpg', type: 'image/jpeg'};
const LAYOUT = paddedLayout(3000, 4000);
const CROPPED = {name: 'avatar-cropped.jpg', type: 'image/jpeg'};
const PADDED_FACE = {x: 0.5, y: 0.2, width: 0.15, height: 0.2};

const streamFrames = (...frames) => {
    imageGenerationService.generateImageStream.mockImplementation(async (_prompt, {onEvent}) => {
        frames.forEach((frame) => onEvent(frame));
    });
};

const prepare = () => {
    paddedSquareFromFile.mockResolvedValue({file: PADDED, layout: LAYOUT});
    dataUrlFromFile.mockResolvedValue('data:image/jpeg;base64,AAAA');
    userAvatarService.frame.mockResolvedValue(PADDED_FACE);
    croppedImageFromFile.mockResolvedValue(CROPPED);
    attachmentService.stageAttachment.mockResolvedValue({id: 'attachment-1'});
    attachmentService.deleteAttachment.mockResolvedValue(undefined);
    generatedImageService.deleteImage.mockResolvedValue(undefined);
    imageGenerationService.fetchGeneratedImageBlob.mockResolvedValue(new Blob(['png'], {type: 'image/png'}));
};

afterEach(() => {
    vi.clearAllMocks();
});

describe('avatarFramingService.crop', () => {
    it('sends the padded square, maps the face back to the original and crops the original around it', async () => {
        prepare();
        const signal = new AbortController().signal;

        const cropped = await avatarFramingService.crop(PHOTO, {signal});

        expect(paddedSquareFromFile).toHaveBeenCalledWith(PHOTO);
        expect(dataUrlFromFile).toHaveBeenCalledWith(PADDED);
        expect(userAvatarService.frame).toHaveBeenCalledWith('data:image/jpeg;base64,AAAA', {signal});
        const [croppedFrom, face] = croppedImageFromFile.mock.calls[0];
        expect(croppedFrom).toBe(PHOTO);
        expect(face.x).toBeCloseTo((500 - 125) / 750);
        expect(face.y).toBeCloseTo(0.2);
        expect(face.width).toBeCloseTo(150 / 750);
        expect(face.height).toBeCloseTo(0.2);
        expect(cropped).toBe(CROPPED);
        expect(attachmentService.stageAttachment).not.toHaveBeenCalled();
    });

    it('reports its stages in order, ending at 100%', async () => {
        prepare();
        const updates = [];

        await avatarFramingService.crop(PHOTO, {onProgress: (update) => updates.push(update)});

        expect(updates.map((update) => update.message)).toEqual(['Preparing your photo', 'Finding your face', 'Cropping', 'Cropped']);
        expect(updates.map((update) => update.percent)).toEqual([5, 20, 90, 100]);
    });

    it('passes on why the photo could not be framed', async () => {
        prepare();
        userAvatarService.frame.mockRejectedValue(Object.assign(new Error('422'), {serverMessage: 'No face was found in that photo.'}));

        await expect(avatarFramingService.crop(PHOTO)).rejects.toMatchObject({serverMessage: 'No face was found in that photo.'});
        expect(croppedImageFromFile).not.toHaveBeenCalled();
    });

    it('stops when cancelled while the vision model works', async () => {
        prepare();
        const abortController = new AbortController();
        userAvatarService.frame.mockImplementation(async () => {
            abortController.abort();
            return PADDED_FACE;
        });

        await expect(avatarFramingService.crop(PHOTO, {signal: abortController.signal})).rejects.toMatchObject({name: 'AbortError'});
        expect(croppedImageFromFile).not.toHaveBeenCalled();
    });
});

describe('avatarFramingService.cropWithAi', () => {
    it('crops first, then sends the square to the image editor with the polish prompt', async () => {
        prepare();
        streamFrames({event: 'complete', data: JSON.stringify({imageId: 'image-1'})});

        const edited = await avatarFramingService.cropWithAi(PHOTO);

        expect(croppedImageFromFile).toHaveBeenCalledWith(PHOTO, expect.objectContaining({y: expect.any(Number)}));
        expect(attachmentService.stageAttachment).toHaveBeenCalledWith(CROPPED);
        const [prompt, options] = imageGenerationService.generateImageStream.mock.calls[0];
        expect(prompt).toBe(POLISH_PROMPT);
        expect(options.referenceAttachmentIds).toEqual(['attachment-1']);
        expect(edited).toBeInstanceOf(File);
        expect(attachmentService.deleteAttachment).toHaveBeenCalledWith('attachment-1');
        expect(generatedImageService.deleteImage).toHaveBeenCalledWith('image-1');
    });

    it('maps the image service progress onto the bar after the crop', async () => {
        prepare();
        streamFrames(
            {event: 'progress', data: JSON.stringify({percent: 0, message: 'Waiting for the GPU (1 job ahead)'})},
            {event: 'progress', data: JSON.stringify({percent: 50, message: 'Generating, step 10 of 20'})},
            {event: 'complete', data: JSON.stringify({imageId: 'image-1'})},
        );
        const updates = [];

        await avatarFramingService.cropWithAi(PHOTO, {onProgress: (update) => updates.push(update)});

        expect(updates.find((update) => update.message === 'Cropped').percent).toBe(30);
        expect(updates.find((update) => update.message === 'Waiting for the GPU (1 job ahead)').percent).toBe(35);
        expect(updates.find((update) => update.message === 'Generating, step 10 of 20').percent).toBe(67);

        const percents = updates.map((update) => update.percent);
        expect([...percents].sort((a, b) => a - b)).toEqual(percents);
    });

    it('throws the generation failure and still deletes the staged photo', async () => {
        prepare();
        streamFrames({event: 'error', data: JSON.stringify({code: GENERATION_TIMEOUT})});

        await expect(avatarFramingService.cropWithAi(PHOTO)).rejects.toMatchObject({code: GENERATION_TIMEOUT});
        expect(attachmentService.deleteAttachment).toHaveBeenCalledWith('attachment-1');
        expect(imageGenerationService.fetchGeneratedImageBlob).not.toHaveBeenCalled();
    });

    it('fails when the stream ends without an image', async () => {
        prepare();
        streamFrames();

        await expect(avatarFramingService.cropWithAi(PHOTO)).rejects.toBeInstanceOf(ImageGenerationError);
    });

    it('still returns the image when cleaning up fails', async () => {
        prepare();
        attachmentService.deleteAttachment.mockRejectedValue(new Error('gone'));
        generatedImageService.deleteImage.mockRejectedValue(new Error('gone'));
        streamFrames({event: 'complete', data: JSON.stringify({imageId: 'image-1'})});

        await expect(avatarFramingService.cropWithAi(PHOTO)).resolves.toBeInstanceOf(File);
    });
});
