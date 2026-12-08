import {useEffect, useState} from 'react';
import log from 'loglevel';
import authService from '../service/AuthService.js';

function useSignedInUserId() {
    const [userId, setUserId] = useState(null);

    useEffect(() => {
        let cancelled = false;

        authService.getUserId()
            .then((resolvedUserId) => {
                if (!cancelled) {
                    setUserId(resolvedUserId);
                }
            })
            .catch((caughtError) => log.error('[useSignedInUserId] Could not read the signed-in user', caughtError));

        return () => {
            cancelled = true;
        };
    }, []);

    return userId;
}

export default useSignedInUserId;
