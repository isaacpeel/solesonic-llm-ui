export const SETTINGS_SECTIONS = {
    USER: 'user',
    ADMIN: 'admin'
};

const SECTION_BASE_PATHS = {
    [SETTINGS_SECTIONS.USER]: '/settings',
    [SETTINGS_SECTIONS.ADMIN]: '/admin'
};

export const sectionPath = (section, path) => `${SECTION_BASE_PATHS[section]}/${path}`;

export const levelsForSection = (levels, section, requirementOf, isPermitted) => {
    return levels.filter((level) => {
        const requirement = requirementOf(level);

        if (section === SETTINGS_SECTIONS.ADMIN) {
            return Boolean(requirement) && isPermitted(requirement);
        }

        return !requirement;
    });
};
