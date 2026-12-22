import {useEffect, useState} from 'react';
import {FingerPrintIcon} from '@heroicons/react/24/solid';
import {toast} from 'react-toastify';
import log from 'loglevel';

import {useKeycloak} from '../../providers/KeycloakProvider.jsx';
import passkeyService from '../../service/PasskeyService.js';
import '../connections/ConnectionsSettings.css';
import './SecuritySettings.css';

const ACTION_MESSAGES = {
    'webauthn-register-passwordless': {
        success: 'Passkey added',
        cancelled: 'No passkey was added',
        error: 'Could not add the passkey. Please try again.'
    },
    delete_credential: {
        success: 'Passkey removed',
        cancelled: 'The passkey was not removed',
        error: 'Could not remove the passkey. Please try again.'
    }
};

const messagesFor = (lastAction) => ACTION_MESSAGES[lastAction?.action?.split(':')[0]];

const SecuritySettings = () => {
    const {addPasskey, removePasskey, lastAction, clearLastAction} = useKeycloak();
    const [passkeys, setPasskeys] = useState(null);
    const [loadFailed, setLoadFailed] = useState(false);
    const [leaving, setLeaving] = useState(false);

    useEffect(() => {
        let cancelled = false;

        passkeyService.list()
            .then((result) => {
                if (!cancelled) {
                    setPasskeys(Array.isArray(result) ? result : []);
                    setLoadFailed(false);
                }
            })
            .catch((caughtError) => {
                log.error('[SecuritySettings] Failed to load passkeys:', caughtError);
                if (!cancelled) {
                    setLoadFailed(true);
                }
            });

        return () => {
            cancelled = true;
        };
    }, []);

    useEffect(() => {
        const messages = messagesFor(lastAction);

        if (!messages) {
            return;
        }

        const options = {toastId: 'passkey-action'};

        if (lastAction.status === 'success' || lastAction.status === 'cancelled') {
            toast(messages[lastAction.status], options);
        } else {
            toast.error(messages.error, options);
        }

        clearLastAction();
    }, [lastAction, clearLastAction]);

    useEffect(() => {
        const handlePageShow = () => setLeaving(false);

        window.addEventListener('pageshow', handlePageShow);

        return () => window.removeEventListener('pageshow', handlePageShow);
    }, []);

    const leaveFor = async (startAction) => {
        setLeaving(true);

        try {
            await startAction();
        } catch (caughtError) {
            log.error('[SecuritySettings] Failed to open Keycloak:', caughtError);
            toast.error('Could not open the sign-in page. Please try again.');
            setLeaving(false);
        }
    };

    return (
        <div className="connections-container">
            <h2>Security</h2>
            <p className="settings-content-subtitle">
                Add a passkey to sign in with your fingerprint, face or device PIN.
                Your password keeps working.
            </p>

            <section aria-label="Passkeys">
                <div className="security-section-header">
                    <h3>Passkeys</h3>
                    <button
                        type="button"
                        className="connections-connect-button"
                        onClick={() => leaveFor(addPasskey)}
                        disabled={leaving}
                    >
                        Add a passkey
                    </button>
                </div>

                <div aria-live="polite">
                    {loadFailed && (
                        <div className="connections-message">Could not load your passkeys right now.</div>
                    )}
                    {!loadFailed && passkeys === null && (
                        <div className="connections-meta">Loading your passkeys…</div>
                    )}
                    {!loadFailed && passkeys?.length === 0 && (
                        <div className="connections-meta">You have no passkeys yet.</div>
                    )}
                </div>

                {!loadFailed && passkeys?.map((passkey) => {
                    const name = passkey.label || 'Passkey';

                    return (
                        <div key={passkey.id} className="connections-card" data-testid={`passkey-${passkey.id}`}>
                            <div className="connections-badge security-passkey-badge">
                                <FingerPrintIcon width={20} height={20} color="#ffffff"/>
                            </div>

                            <div className="connections-body">
                                <div className="connections-name security-passkey-name">{name}</div>
                                {passkey.createdAt && (
                                    <div className="connections-meta">
                                        Added {new Date(passkey.createdAt).toLocaleDateString()}
                                    </div>
                                )}
                            </div>

                            <div className="connections-actions">
                                <button
                                    type="button"
                                    className="connections-cancel-button"
                                    aria-label={`Remove ${name}`}
                                    onClick={() => leaveFor(() => removePasskey(passkey.id))}
                                    disabled={leaving}
                                >
                                    Remove
                                </button>
                            </div>
                        </div>
                    );
                })}
            </section>
        </div>
    );
};

export default SecuritySettings;
