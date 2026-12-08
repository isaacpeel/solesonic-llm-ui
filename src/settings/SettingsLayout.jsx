import PropTypes from "prop-types";
import {NavLink, Outlet} from "react-router";
import {ChevronLeftIcon} from "@heroicons/react/24/solid";
import {useSharedData} from "../context/useSharedData.jsx";

import "./UserSettings.css";

const SettingsLayout = ({title, subtitle, navLabel, navGroups}) => {
    const {chatId} = useSharedData();

    return (
        <div className="settings-page">
            <div className="settings-scroll">
                <NavLink to={chatId ? `/chat/${chatId}` : "/"} className="settings-back-link">
                    <ChevronLeftIcon className="settings-back-icon"/>
                    Back to Chat
                </NavLink>

                <h1 className="settings-page-title">{title}</h1>
                <p className="settings-page-subtitle">{subtitle}</p>

                <div className="settings-layout">
                    <nav className="settings-nav" aria-label={navLabel}>
                        {navGroups.map((navGroup) => (
                            <div className="settings-nav-group" key={navGroup.label}>
                                <div className="settings-nav-group-label">{navGroup.label}</div>
                                {navGroup.items.map(({to, label, Icon}) => (
                                    <NavLink
                                        key={to}
                                        to={to}
                                        className={({isActive}) => `settings-nav-row ${isActive ? "selected" : ""}`}
                                    >
                                        <Icon className="settings-nav-icon"/>
                                        <span className="settings-nav-label">{label}</span>
                                    </NavLink>
                                ))}
                            </div>
                        ))}
                    </nav>

                    <section className="settings-content">
                        <Outlet/>
                    </section>
                </div>
            </div>
        </div>
    );
};

SettingsLayout.propTypes = {
    title: PropTypes.string.isRequired,
    subtitle: PropTypes.string.isRequired,
    navLabel: PropTypes.string.isRequired,
    navGroups: PropTypes.arrayOf(PropTypes.shape({
        label: PropTypes.string.isRequired,
        items: PropTypes.arrayOf(PropTypes.shape({
            to: PropTypes.string.isRequired,
            label: PropTypes.string.isRequired,
            Icon: PropTypes.elementType.isRequired
        })).isRequired
    })).isRequired
};

export default SettingsLayout;
