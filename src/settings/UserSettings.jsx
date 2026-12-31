import {
    UserCircleIcon,
    BellIcon,
    ClockIcon,
    ArrowsRightLeftIcon,
    CubeTransparentIcon,
    LightBulbIcon,
    NewspaperIcon,
    ShieldCheckIcon
} from "@heroicons/react/24/solid";
import SettingsLayout from "./SettingsLayout.jsx";

const SETTINGS_NAV_GROUPS = [
    {
        label: "Account",
        items: [
            {to: "/settings/general", label: "General", Icon: UserCircleIcon},
            {to: "/settings/security", label: "Security", Icon: ShieldCheckIcon},
            {to: "/settings/notifications", label: "Notifications", Icon: BellIcon}
        ]
    },
    {
        label: "Connections",
        items: [
            {to: "/settings/connections", label: "Connections", Icon: ArrowsRightLeftIcon}
        ]
    },
    {
        label: "Data",
        items: [
            {to: "/settings/rag", label: "RAG", Icon: CubeTransparentIcon},
            {to: "/settings/memory", label: "Memory", Icon: LightBulbIcon},
            {to: "/settings/interests", label: "Interests", Icon: NewspaperIcon},
            {to: "/settings/scheduled", label: "Scheduled", Icon: ClockIcon}
        ]
    }
];

const UserSettings = () => (
    <SettingsLayout
        title="Settings"
        subtitle="Manage your account, connections, and data."
        navLabel="Settings"
        navGroups={SETTINGS_NAV_GROUPS}
    />
);

export default UserSettings;
