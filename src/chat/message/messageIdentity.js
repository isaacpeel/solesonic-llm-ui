export const ASSISTANT_NAME = 'Izzy-Bot';

export function modelNameOf(message) {
    return message?.model
        || message?.responseMetadata?.routedModel
        || message?.responseMetadata?.model
        || null;
}

export function latestModelName(messages) {
    const list = Array.isArray(messages) ? messages : [];

    for (let index = list.length - 1; index >= 0; index--) {
        const modelName = modelNameOf(list[index]);

        if (modelName) {
            return modelName;
        }
    }

    return null;
}

/*
 * The newest finished assistant reply's model and speed, for the composer's readout. The routed model
 * comes first so an "auto" turn reports the model that actually answered.
 */
/* The newest assistant reply, finished or still streaming: the one whose model and speed the composer owns. */
export function latestResponseKey(messages) {
    const list = Array.isArray(messages) ? messages : [];

    for (let index = list.length - 1; index >= 0; index--) {
        const message = list[index];

        if (message?.type === 'ASSISTANT' && !message.elicitationResponse && !message.ephemeral) {
            return message._key ?? null;
        }
    }

    return null;
}

export function latestResponseStats(messages) {
    const list = Array.isArray(messages) ? messages : [];

    for (let index = list.length - 1; index >= 0; index--) {
        const message = list[index];

        if (message?.type !== 'ASSISTANT' || message.isStreaming || message.ephemeral || message.elicitationResponse) {
            continue;
        }

        const metadata = message.responseMetadata;

        if (!metadata) {
            return null;
        }

        return {
            modelName: metadata.routedModel || metadata.model || message.model || null,
            tokensPerSecond: Number.isFinite(metadata.tokensPerSecond) ? metadata.tokensPerSecond : null,
        };
    }

    return null;
}
