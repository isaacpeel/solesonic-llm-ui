const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const LOCAL_TIME_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const FRACTIONS = [[1 / 8, '⅛'], [1 / 4, '¼'], [1 / 3, '⅓'], [3 / 8, '⅜'], [1 / 2, '½'], [5 / 8, '⅝'], [2 / 3, '⅔'], [3 / 4, '¾'], [7 / 8, '⅞']];
const CLOSE_ENOUGH = 0.03;
const BYTE_UNITS = ['B', 'KB', 'MB', 'GB', 'TB'];

export const textOf = (value) => (typeof value === 'string' ? value.trim() : '');

export const numberOf = (value) => (typeof value === 'number' && Number.isFinite(value) ? value : null);

export const listOf = (values) => (Array.isArray(values) ? values.filter((value) => typeof value === 'object' && value !== null) : []);

export const textsOf = (values) => (Array.isArray(values) ? values.map(textOf).filter(Boolean) : []);

export const fieldsOf = (value, fields) => Object.fromEntries(fields.map((field) => [field, textOf(value?.[field])]));

export function urlOf(value) {
    try {
        const {protocol, href} = new URL(textOf(value));

        return protocol === 'https:' || protocol === 'http:' ? href : '';
    } catch {
        return '';
    }
}

export const sourcesOf = (value) => listOf(value?.sources)
    .map(({name, url}) => ({name: textOf(name), url: urlOf(url)}))
    .filter(({name, url}) => name && url);

export function formatAmount(amount) {
    if (amount === null) {
        return '';
    }

    const whole = Math.floor(amount + CLOSE_ENOUGH);
    const rest = amount - whole;

    if (Math.abs(rest) <= CLOSE_ENOUGH) {
        return String(whole);
    }

    const fraction = FRACTIONS.find(([value]) => Math.abs(rest - value) <= CLOSE_ENOUGH);

    if (fraction && whole < 20) {
        return `${whole || ''}${fraction[1]}`;
    }

    return String(Number(amount.toFixed(amount < 10 ? 1 : 0)));
}

/* "1 cup" and "½ cup", of a unit that is written for more than one. */
export const unitFor = (amount, unit) => (amount !== null && amount <= 1 ? unit.replace(/([^s])s$/, '$1') : unit);

export function formatBytes(bytes) {
    const unit = bytes > 0 ? Math.min(Math.floor(Math.log10(bytes) / 3), BYTE_UNITS.length - 1) : 0;
    const value = bytes / 1000 ** unit;

    return `${value.toFixed(unit > 0 && value < 100 ? 1 : 0)} ${BYTE_UNITS[unit]}`;
}

export const formatCount = (count) => count.toLocaleString('en-US');

export function formatDay(day, options = {weekday: 'short', month: 'short', day: 'numeric', year: 'numeric'}) {
    return DAY_PATTERN.test(day) ? new Date(`${day}T00:00:00Z`).toLocaleDateString('en-US', {...options, timeZone: 'UTC'}) : '';
}

/* An agent writes a time in the user's own zone, so it is read as written and never moved to the browser's. */
export function formatMoment(value, options = {month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'}) {
    return LOCAL_TIME_PATTERN.test(value) ? new Date(`${value.slice(0, 16)}:00Z`).toLocaleString('en-US', {...options, timeZone: 'UTC'}) : '';
}

export const plural = (count, one, many = `${one}s`) => `${formatCount(count)} ${count === 1 ? one : many}`;
