const listeners = new Set();

const interestOfferEvents = {
    announce: (chatId, value) => {
        if (!value?.offerId || !value?.label) {
            return;
        }

        const offer = {id: value.offerId, label: value.label};

        listeners.forEach((listener) => listener(chatId, offer));
    },

    subscribe: (listener) => {
        listeners.add(listener);

        return () => listeners.delete(listener);
    },
};

export default interestOfferEvents;
