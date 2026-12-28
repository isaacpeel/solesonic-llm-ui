import {useEffect, useState} from 'react';
import PropTypes from 'prop-types';

/**
 * The initials fallback every avatar in the app shares: given/last name first, then username,
 * then '?'. Moved here from GeneralUserSettings so every site renders the same fallback.
 */
export const initialsFor = (user) => {
    const firstInitial = user?.given_name?.[0] ?? '';
    const lastInitial = user?.family_name?.[0] ?? '';

    if (firstInitial || lastInitial) {
        return `${firstInitial}${lastInitial}`.toUpperCase();
    }

    return (user?.preferred_username?.[0] ?? '?').toUpperCase();
};

/**
 * Shows the avatar image when there is one; otherwise (or when the image fails to load) renders
 * the caller-provided fallback, which keeps each site's existing initials styling intact.
 */
export function AvatarImage({src, alt, className, children}) {
    const [failed, setFailed] = useState(false);

    // A changed src (new upload, removal) gets a fresh chance to load.
    useEffect(() => {
        setFailed(false);
    }, [src]);

    if (src && !failed) {
        return <img src={src} alt={alt ?? ''} className={className} onError={() => setFailed(true)}/>;
    }

    return children ?? null;
}

AvatarImage.propTypes = {
    src: PropTypes.string,
    alt: PropTypes.string,
    className: PropTypes.string,
    children: PropTypes.node,
};