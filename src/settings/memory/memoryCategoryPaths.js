import {sectionPath, SETTINGS_SECTIONS} from '../settingsSections.js';
import {NO_ADMIN_ACCESS_MESSAGE} from './memoryLabels.js';

export const CATEGORY_MOVES = {
    RENAME: 'rename',
    MERGE: 'merge',
};

const REFUSED_STATUSES = [400, 404, 409];

export const categoryLabel = (kind, path) => `${kind.toLowerCase()}.${path}`;

export const categoryMemoriesPath = (kind, path) => {
    const searchParams = new URLSearchParams({kind, category: path});

    return `${sectionPath(SETTINGS_SECTIONS.ADMIN, 'memory/all')}?${searchParams}`;
};

export const isInGroup = (group, path) => path === group || path.startsWith(`${group}.`);

const withAncestors = (path) => {
    const parts = path.split('.');

    return parts.map((_, index) => parts.slice(0, index + 1).join('.'));
};

export const allGroups = (categories) => {
    return [...new Set(categories.flatMap((category) => withAncestors(category.path)))].sort();
};

const childrenOf = (paths, parent) => {
    const depth = parent ? parent.split('.').length + 1 : 1;

    return paths
        .filter((path) => path.split('.').length === depth && (!parent || isInGroup(parent, path)))
        .map((path) => ({path, name: path.split('.').at(-1), children: childrenOf(paths, path)}));
};

export const categoryTree = (categories, kind) => {
    return childrenOf(allGroups(categories.filter((category) => category.kinds.includes(kind))), null);
};

export const categoryErrorMessage = (caughtError, fallback) => {
    if (caughtError.status === 403) {
        return NO_ADMIN_ACCESS_MESSAGE;
    }

    return REFUSED_STATUSES.includes(caughtError.status) && caughtError.serverMessage
        ? caughtError.serverMessage
        : fallback;
};
