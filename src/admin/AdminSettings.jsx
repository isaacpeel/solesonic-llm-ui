import {Navigate} from "react-router";
import {useKeycloak} from "../providers/KeycloakProvider.jsx";
import SettingsLayout from "../settings/SettingsLayout.jsx";
import {visibleAdminNavGroups} from "./adminNavigation.js";

const AdminSettings = () => {
    const {hasRole, hasGroup} = useKeycloak();
    const navGroups = visibleAdminNavGroups(hasRole, hasGroup);

    if (navGroups.length === 0) {
        return <Navigate to="/settings" replace/>;
    }

    return (
        <SettingsLayout
            title="Administration"
            subtitle="Manage model access and workspace-wide data."
            navLabel="Administration"
            navGroups={navGroups}
        />
    );
};

export default AdminSettings;
