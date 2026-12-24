const TIME = { hour: 'numeric', minute: '2-digit' };
const DAY = { weekday: 'short', month: 'short', day: 'numeric' };

export function openUntil(expiresAt, now = new Date()) {
    const expiry = expiresAt ? new Date(expiresAt) : null;

    if (!expiry || Number.isNaN(expiry.getTime())) {
        return null;
    }

    const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const time = expiry.toLocaleTimeString([], TIME);

    if (expiry.toDateString() === now.toDateString()) {
        return `Open until today, ${time}`;
    }

    if (expiry.toDateString() === tomorrow.toDateString()) {
        return `Open until tomorrow, ${time}`;
    }

    return `Open until ${expiry.toLocaleDateString([], DAY)}, ${time}`;
}
