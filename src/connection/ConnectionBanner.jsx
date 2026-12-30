import {useSyncExternalStore} from 'react';
import {isReconnecting, observeConnection} from './connectionStatus.js';
import './ConnectionBanner.css';

function ConnectionBanner() {
    const reconnecting = useSyncExternalStore(observeConnection, isReconnecting);

    if (!reconnecting) {
        return null;
    }

    return (
        <div className="connection-banner" role="status">
            <span className="connection-banner-spinner" aria-hidden="true"/>
            Reconnecting…
        </div>
    );
}

export default ConnectionBanner;
