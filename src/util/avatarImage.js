/**
 * Client-side avatar preparation: center-crop to a square, encode under the API's size cap, and
 * hand back a data URL for `PUT /users/{userId}/avatar`. The server re-validates everything —
 * this only spares the user a rejected upload.
 */
export const AVATAR_SIZE_PX = 256;

/**
 * The server caps a decoded avatar at 100 KB, and the base64 the API accepts is capped just above
 * that. A 256×256 webp is usually far under it, but a photo with heavy detail can still land over —
 * the quality ladder below is how the client keeps uploads under the line.
 */
export const MAX_AVATAR_DATA_URL_LENGTH = 136_000;

const AVATAR_MIME_TYPES = ['image/webp', 'image/jpeg', 'image/png'];

const ACCEPTED_AVATAR_CONTENT_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

const ACCEPT_ATTRIBUTE = ACCEPTED_AVATAR_CONTENT_TYPES.join(',');

/**
 * The source square for a center crop, as drawImage source coordinates. Pure so the geometry is
 * testable without a canvas.
 */
export function centerCropSource(imageWidth, imageHeight) {
    const sourceSize = Math.min(imageWidth, imageHeight);

    return {
        sourceX: (imageWidth - sourceSize) / 2,
        sourceY: (imageHeight - sourceSize) / 2,
        sourceSize,
    };
}

function loadImage(objectUrl) {
    return new Promise((resolve, reject) => {
        const imageElement = new Image();

        imageElement.onload = () => resolve(imageElement);
        imageElement.onerror = () => reject(new Error('The image could not be decoded'));
        imageElement.src = objectUrl;
    });
}

function dataUrlFrom(canvasElement, mimeType, quality) {
    // A canvas that cannot encode the requested type silently answers with a PNG data URL.
    const dataUrl = canvasElement.toDataURL(mimeType, quality);

    if (!dataUrl.startsWith(`data:${mimeType}`)) {
        return null;
    }

    return dataUrl;
}

/**
 * Center-crops an image file to a square and encodes it as a data URL the API will accept.
 * Prefers webp (smallest), falls back to jpeg, then png. Never returns something over the API's
 * size cap; throws when the file cannot be cropped or stays oversized at every quality.
 */
export async function avatarDataUrlFromFile(file) {
    if (!file || !ACCEPTED_AVATAR_CONTENT_TYPES.includes(file.type)) {
        throw new Error('Choose a png, jpeg or webp image');
    }

    const objectUrl = URL.createObjectURL(file);

    try {
        const imageElement = await loadImage(objectUrl);
        const {sourceX, sourceY, sourceSize} = centerCropSource(imageElement.naturalWidth, imageElement.naturalHeight);

        const canvasElement = document.createElement('canvas');
        canvasElement.width = AVATAR_SIZE_PX;
        canvasElement.height = AVATAR_SIZE_PX;

        const drawingContext = canvasElement.getContext('2d');

        if (!drawingContext) {
            throw new Error('Your browser cannot crop images');
        }

        drawingContext.drawImage(imageElement, sourceX, sourceY, sourceSize, sourceSize, 0, 0, AVATAR_SIZE_PX, AVATAR_SIZE_PX);

        for (const mimeType of AVATAR_MIME_TYPES) {
            for (const quality of mimeType === 'image/png' ? [undefined] : [0.85, 0.7, 0.5]) {
                const dataUrl = dataUrlFrom(canvasElement, mimeType, quality);

                if (dataUrl && dataUrl.length <= MAX_AVATAR_DATA_URL_LENGTH) {
                    return dataUrl;
                }
            }
        }

        throw new Error('The image is too detailed to upload. Try a simpler one.');
    } finally {
        URL.revokeObjectURL(objectUrl);
    }
}

export const FRAMING_CANVAS_PX = 1000;
export const PORTRAIT_FACE_SCALE = 2.6;
export const PORTRAIT_FACE_CENTER_Y = 0.42;

const PADDING_COLOR = '#808080';

export function isAcceptedAvatarFile(file) {
    return !!file && ACCEPTED_AVATAR_CONTENT_TYPES.includes(file.type);
}

export function paddedLayout(imageWidth, imageHeight, size = FRAMING_CANVAS_PX) {
    const scale = size / Math.max(imageWidth, imageHeight);
    const width = imageWidth * scale;
    const height = imageHeight * scale;

    return {size, width, height, offsetX: (size - width) / 2, offsetY: (size - height) / 2};
}

const clampFraction = (value) => Math.min(Math.max(value, 0), 1);

export function framingInOriginal(paddedFraming, layout) {
    const toX = (fraction) => clampFraction((fraction * layout.size - layout.offsetX) / layout.width);
    const toY = (fraction) => clampFraction((fraction * layout.size - layout.offsetY) / layout.height);

    const left = toX(paddedFraming.x);
    const right = toX(paddedFraming.x + paddedFraming.width);
    const top = toY(paddedFraming.y);
    const bottom = toY(paddedFraming.y + paddedFraming.height);

    return {x: left, y: top, width: right - left, height: bottom - top};
}

export async function paddedSquareFromFile(file) {
    if (!isAcceptedAvatarFile(file)) {
        throw new Error('Choose a png, jpeg or webp image');
    }

    const objectUrl = URL.createObjectURL(file);

    try {
        const imageElement = await loadImage(objectUrl);
        const layout = paddedLayout(imageElement.naturalWidth, imageElement.naturalHeight);

        const canvasElement = document.createElement('canvas');
        canvasElement.width = layout.size;
        canvasElement.height = layout.size;

        const drawingContext = canvasElement.getContext('2d');

        if (!drawingContext) {
            throw new Error('Your browser cannot resize images');
        }

        drawingContext.fillStyle = PADDING_COLOR;
        drawingContext.fillRect(0, 0, layout.size, layout.size);
        drawingContext.drawImage(imageElement, layout.offsetX, layout.offsetY, layout.width, layout.height);

        const jpegBlob = await new Promise((resolve) => canvasElement.toBlob(resolve, 'image/jpeg', 0.9));

        if (!jpegBlob) {
            throw new Error('The image could not be prepared');
        }

        return {file: new File([jpegBlob], 'avatar-framing.jpg', {type: 'image/jpeg'}), layout};
    } finally {
        URL.revokeObjectURL(objectUrl);
    }
}

export const CROPPED_MAX_EDGE_PX = 1024;

export function squareCropSource(imageWidth, imageHeight, faceFraming,
                                 faceScale = PORTRAIT_FACE_SCALE, faceCenterY = PORTRAIT_FACE_CENTER_Y) {
    const faceWidth = faceFraming.width * imageWidth;
    const faceHeight = faceFraming.height * imageHeight;
    const faceCenterX = faceFraming.x * imageWidth + faceWidth / 2;
    const faceMiddleY = faceFraming.y * imageHeight + faceHeight / 2;

    const sourceSize = Math.min(Math.max(faceWidth, faceHeight) * faceScale, imageWidth, imageHeight);

    return {
        sourceX: Math.min(Math.max(faceCenterX - sourceSize / 2, 0), imageWidth - sourceSize),
        sourceY: Math.min(Math.max(faceMiddleY - sourceSize * faceCenterY, 0), imageHeight - sourceSize),
        sourceSize,
    };
}

export async function croppedImageFromFile(file, framing) {
    if (!isAcceptedAvatarFile(file)) {
        throw new Error('Choose a png, jpeg or webp image');
    }

    const objectUrl = URL.createObjectURL(file);

    try {
        const imageElement = await loadImage(objectUrl);
        const {sourceX, sourceY, sourceSize} = squareCropSource(imageElement.naturalWidth, imageElement.naturalHeight, framing);
        const outputSize = Math.max(1, Math.round(Math.min(sourceSize, CROPPED_MAX_EDGE_PX)));

        const canvasElement = document.createElement('canvas');
        canvasElement.width = outputSize;
        canvasElement.height = outputSize;

        const drawingContext = canvasElement.getContext('2d');

        if (!drawingContext) {
            throw new Error('Your browser cannot crop images');
        }

        drawingContext.drawImage(imageElement, sourceX, sourceY, sourceSize, sourceSize, 0, 0, outputSize, outputSize);

        const jpegBlob = await new Promise((resolve) => canvasElement.toBlob(resolve, 'image/jpeg', 0.92));

        if (!jpegBlob) {
            throw new Error('The image could not be cropped');
        }

        return new File([jpegBlob], 'avatar-cropped.jpg', {type: 'image/jpeg'});
    } finally {
        URL.revokeObjectURL(objectUrl);
    }
}

export function dataUrlFromFile(file) {
    return new Promise((resolve, reject) => {
        const fileReader = new FileReader();

        fileReader.onload = () => resolve(fileReader.result);
        fileReader.onerror = () => reject(new Error('The image could not be read'));
        fileReader.readAsDataURL(file);
    });
}

export {ACCEPT_ATTRIBUTE};

export default avatarDataUrlFromFile;