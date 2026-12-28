import {Navigate} from "react-router";
import {useKeycloak} from "../providers/KeycloakProvider.jsx";
import {firstAdminPath} from "./adminNavigation.js";

const AdminIndex = () => {
    const {hasRole, hasGroup} = useKeycloak();

    return <Navigate to={firstAdminPath(hasRole, hasGroup) ?? "/settings"} replace/>;
};

export default AdminIndex;
