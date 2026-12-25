const SILENT_CLIP_SAMPLE_RATE = 8000;
const SILENT_CLIP_SAMPLE_COUNT = 800;

let builtDataUri = null;

export function silentClipDataUri() {
    builtDataUri ??= buildSilentClipDataUri();

    return builtDataUri;
}

/* A short 8-bit mono WAV of silence, built here so the unlock needs no asset request. */
function buildSilentClipDataUri() {
    const headerByteCount = 44;
    const clipBytes = new Uint8Array(headerByteCount + SILENT_CLIP_SAMPLE_COUNT);
    const clipView = new DataView(clipBytes.buffer);

    const writeAscii = (byteOffset, text) => {
        for (let charIndex = 0; charIndex < text.length; charIndex += 1) {
            clipBytes[byteOffset + charIndex] = text.charCodeAt(charIndex);
        }
    };

    writeAscii(0, 'RIFF');
    clipView.setUint32(4, 36 + SILENT_CLIP_SAMPLE_COUNT, true);
    writeAscii(8, 'WAVE');
    writeAscii(12, 'fmt ');
    clipView.setUint32(16, 16, true);
    clipView.setUint16(20, 1, true);
    clipView.setUint16(22, 1, true);
    clipView.setUint32(24, SILENT_CLIP_SAMPLE_RATE, true);
    clipView.setUint32(28, SILENT_CLIP_SAMPLE_RATE, true);
    clipView.setUint16(32, 1, true);
    clipView.setUint16(34, 8, true);
    writeAscii(36, 'data');
    clipView.setUint32(40, SILENT_CLIP_SAMPLE_COUNT, true);
    clipBytes.fill(128, headerByteCount);

    let binaryText = '';

    for (const clipByte of clipBytes) {
        binaryText += String.fromCharCode(clipByte);
    }

    return `data:audio/wav;base64,${btoa(binaryText)}`;
}
