import PropTypes from "prop-types";
import {Navigate, NavLink, useParams} from "react-router";

import {useKeycloak} from "../../providers/KeycloakProvider.jsx";
import {DEFAULT_ADMIN_MEMORY_LEVEL, DEFAULT_MEMORY_LEVEL, findMemoryLevel, visibleMemoryLevels} from "./memoryLevels.js";
import {sectionPath, SETTINGS_SECTIONS} from "../settingsSections.js";
import MyMemories from "./MyMemories.jsx";
import AllMemories from "./AllMemories.jsx";
import MemoryCategories from "./MemoryCategories.jsx";
import MemoryReflections from "./MemoryReflections.jsx";
import MemoryStatus from "./MemoryStatus.jsx";
import "./MemoryManagement.css";

const LEVEL_VIEWS = {
    mine: MyMemories,
    all: AllMemories,
    categories: MemoryCategories,
    reflections: MemoryReflections,
    status: MemoryStatus,
};

const SECTION_COPY = {
    [SETTINGS_SECTIONS.USER]: {
        defaultLevel: DEFAULT_MEMORY_LEVEL,
        subtitle: "What the assistant has learned from your conversations, and the means to correct it."
    },
    [SETTINGS_SECTIONS.ADMIN]: {
        defaultLevel: DEFAULT_ADMIN_MEMORY_LEVEL,
        subtitle: "Every user's memories and the background reflection that builds them."
    }
};

const MemoryManagement = ({section = SETTINGS_SECTIONS.USER}) => {
    const {level} = useParams();
    const {hasGroup} = useKeycloak();
    const sectionCopy = SECTION_COPY[section];

    const memoryLevel = findMemoryLevel(level);
    const availableLevels = visibleMemoryLevels(hasGroup, section);
    const levelAllowed = Boolean(memoryLevel) && availableLevels.some((candidate) => candidate.level === memoryLevel.level);

    if (!levelAllowed) {
        if (availableLevels.length === 0) {
            return null;
        }

        return <Navigate to={sectionPath(section, `memory/${sectionCopy.defaultLevel}`)} replace/>;
    }

    const LevelView = LEVEL_VIEWS[memoryLevel.level];

    return (
        <div className="memory-management">
            <h2>Memory</h2>
            <p className="settings-content-subtitle">
                {sectionCopy.subtitle}
            </p>

            {availableLevels.length > 1 && (
                <nav className="memory-tab-bar" aria-label="Memory sections">
                    {availableLevels.map((candidate) => (
                        <NavLink
                            key={candidate.level}
                            to={sectionPath(section, `memory/${candidate.level}`)}
                            className={({isActive}) => `memory-tab ${isActive ? "active" : ""}`}
                        >
                            {candidate.label}
                        </NavLink>
                    ))}
                </nav>
            )}

            <p className="memory-level-description">{memoryLevel.description}</p>

            <LevelView key={memoryLevel.level}/>
        </div>
    );
};

MemoryManagement.propTypes = {
    section: PropTypes.oneOf(Object.values(SETTINGS_SECTIONS))
};

export default MemoryManagement;
