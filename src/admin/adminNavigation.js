import {CubeTransparentIcon, KeyIcon, LightBulbIcon, PhotoIcon} from "@heroicons/react/24/solid";
import {GROUPS, ROLES} from "../authorizer/roles.js";

const ADMIN_NAV_GROUPS = [
    {
        label: "Access",
        items: [
            {to: "/admin/model-access", label: "Model Access", Icon: KeyIcon, requiresRole: ROLES.LLM_KEY_ADMIN}
        ]
    },
    {
        label: "Data",
        items: [
            {to: "/admin/rag", label: "Global RAG", Icon: CubeTransparentIcon, requiresRole: ROLES.RAG_ADMIN},
            {to: "/admin/gallery", label: "Gallery", Icon: PhotoIcon, requiresRole: ROLES.IMAGE_ADMIN},
            {to: "/admin/memory", label: "Memory", Icon: LightBulbIcon, requiresGroup: GROUPS.IZZY_BOT_ADMIN}
        ]
    }
];

const itemPermitted = (item, hasRole, hasGroup) => {
    if (item.requiresRole) {
        return hasRole(item.requiresRole);
    }

    return hasGroup(item.requiresGroup);
};

export const visibleAdminNavGroups = (hasRole, hasGroup) => ADMIN_NAV_GROUPS
    .map((navGroup) => ({
        ...navGroup,
        items: navGroup.items.filter((item) => itemPermitted(item, hasRole, hasGroup))
    }))
    .filter((navGroup) => navGroup.items.length > 0);

export const hasAdminAccess = (hasRole, hasGroup) => visibleAdminNavGroups(hasRole, hasGroup).length > 0;

export const firstAdminPath = (hasRole, hasGroup) => visibleAdminNavGroups(hasRole, hasGroup)[0]?.items[0]?.to ?? null;
