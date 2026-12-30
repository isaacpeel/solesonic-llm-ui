import {createContext, useEffect, useMemo, useState} from 'react';
import PropTypes from 'prop-types';
import log from 'loglevel';
import featureFlagService from '../service/FeatureFlagService.js';
import {isPageHidden, observePageResumed} from '../util/pageLifecycle.js';

export const FLAG_POLL_MILLISECONDS = 10000;
const MEDIA_DETAILS_FLAG = 'media-details';

const FeatureFlagsContext = createContext({mediaDetails: false});

export function FeatureFlagsProvider({children}) {
    const [mediaDetails, setMediaDetails] = useState(false);

    useEffect(() => {
        let active = true;

        const refresh = async () => {
            try {
                const enabled = await featureFlagService.isEnabled(MEDIA_DETAILS_FLAG);

                if (active) {
                    setMediaDetails(enabled);
                }
            } catch (caughtError) {
                log.debug('[FeatureFlags] Could not refresh the flags', caughtError);
            }
        };

        void refresh();

        const interval = setInterval(() => {
            if (!isPageHidden()) {
                void refresh();
            }
        }, FLAG_POLL_MILLISECONDS);
        const stopObservingResumed = observePageResumed(() => void refresh());

        return () => {
            active = false;
            clearInterval(interval);
            stopObservingResumed();
        };
    }, []);

    const flags = useMemo(() => ({mediaDetails}), [mediaDetails]);

    return <FeatureFlagsContext.Provider value={flags}>{children}</FeatureFlagsContext.Provider>;
}

FeatureFlagsProvider.propTypes = {
    children: PropTypes.node,
};

export {FeatureFlagsContext};
