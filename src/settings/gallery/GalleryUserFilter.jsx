import {useEffect, useState} from "react";
import PropTypes from "prop-types";
import log from "loglevel";

import mediaAdminService from "../../service/MediaAdminService.js";

function GalleryUserFilter({value, onChange}) {
    const [owners, setOwners] = useState([]);
    const [loadFailed, setLoadFailed] = useState(false);

    useEffect(() => {
        let active = true;

        mediaAdminService.findOwners()
            .then((loadedOwners) => {
                if (active) {
                    setOwners(loadedOwners);
                }
            })
            .catch((caughtError) => {
                log.error('[GalleryUserFilter] Failed to load users', caughtError);

                if (active) {
                    setLoadFailed(true);
                }
            });

        return () => {
            active = false;
        };
    }, []);

    return (
        <div className="media-gallery-user-filter">
            <label className="media-gallery-user-filter-label" htmlFor="galleryUserFilter">User</label>
            <select
                id="galleryUserFilter"
                className="media-gallery-user-filter-select"
                value={value}
                onChange={(event) => onChange(event.target.value)}
            >
                <option value="">All users</option>
                {owners.map((owner) => (
                    <option key={owner.userId} value={owner.userId}>
                        {owner.username || "Unknown user"}
                    </option>
                ))}
            </select>
            {loadFailed && <span className="media-gallery-user-filter-error" role="alert">Could not load users</span>}
        </div>
    );
}

GalleryUserFilter.propTypes = {
    value: PropTypes.string.isRequired,
    onChange: PropTypes.func.isRequired
};

export default GalleryUserFilter;
