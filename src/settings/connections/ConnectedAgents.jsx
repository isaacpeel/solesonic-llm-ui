import {useCallback, useEffect, useState} from 'react';
import {CheckCircleIcon, CpuChipIcon, MinusCircleIcon} from '@heroicons/react/24/solid';
import {toast} from 'react-toastify';
import log from 'loglevel';

import agentDelegationService from '../../service/AgentDelegationService.js';
import './ConnectionsSettings.css';

const AGENT_DETAILS = {
    jobs: {
        name: 'Jobs agent',
        description: 'Sends you new job alerts as chats, even when you are not signed in.'
    }
};

const detailsFor = (agent) => AGENT_DETAILS[agent] ?? {
    name: `${agent.charAt(0).toUpperCase()}${agent.slice(1)} agent`,
    description: 'Can act for you while you are away.'
};

const formatDate = (value) => value ? new Date(value).toLocaleString() : null;

const ConnectedAgents = () => {
    const [delegations, setDelegations] = useState([]);
    const [busyAgent, setBusyAgent] = useState(null);
    const [loadFailed, setLoadFailed] = useState(false);

    const load = useCallback(async () => {
        try {
            const result = await agentDelegationService.list();
            setDelegations(Array.isArray(result) ? result : []);
            setLoadFailed(false);
        } catch (caughtError) {
            log.error('[ConnectedAgents] Failed to load agent delegations:', caughtError);
            setLoadFailed(true);
        }
    }, []);

    useEffect(() => {
        let cancelled = false;

        agentDelegationService.list()
            .then((result) => {
                if (!cancelled) {
                    setDelegations(Array.isArray(result) ? result : []);
                    setLoadFailed(false);
                }
            })
            .catch((caughtError) => {
                log.error('[ConnectedAgents] Failed to load agent delegations:', caughtError);
                if (!cancelled) {
                    setLoadFailed(true);
                }
            });

        return () => {
            cancelled = true;
        };
    }, []);

    const toggle = async (delegation) => {
        const {name} = detailsFor(delegation.agent);
        setBusyAgent(delegation.agent);

        try {
            if (delegation.granted) {
                await agentDelegationService.revoke(delegation.agent);
                toast(`${name} can no longer act for you`);
            } else {
                await agentDelegationService.grant(delegation.agent);
                toast(`${name} can now act for you`);
            }
            await load();
        } catch (caughtError) {
            log.error('[ConnectedAgents] Failed to change agent delegation:', caughtError);
            toast.error(`Could not update ${name}. Please try again.`);
        } finally {
            setBusyAgent(null);
        }
    };

    if (loadFailed) {
        return (
            <section className="connections-agents" aria-label="Connected agents">
                <h3>Connected agents</h3>
                <div className="connections-message">Could not load your connected agents right now.</div>
            </section>
        );
    }

    if (delegations.length === 0) {
        return null;
    }

    return (
        <section className="connections-agents" aria-label="Connected agents">
            <h3>Connected agents</h3>
            <p className="settings-content-subtitle">
                Agents you allow here may act for you in the background. Remove an agent to stop it at once.
            </p>

            {delegations.map((delegation) => {
                const {name, description} = detailsFor(delegation.agent);
                const lastUsed = formatDate(delegation.lastUsed);

                return (
                    <div key={delegation.agent} className="connections-card" data-testid={`agent-${delegation.agent}`}>
                        <div className="connections-badge" style={{backgroundColor: '#4B5563'}}>
                            <CpuChipIcon width={20} height={20} color="#ffffff"/>
                        </div>

                        <div className="connections-body">
                            <div className="connections-name">{name}</div>
                            {delegation.granted ? (
                                <span className="connections-status connections-status-connected">
                                    <CheckCircleIcon className="connections-status-icon"/>
                                    Allowed
                                </span>
                            ) : (
                                <span className="connections-status connections-status-disconnected">
                                    <MinusCircleIcon className="connections-status-icon"/>
                                    Not allowed
                                </span>
                            )}
                            <div className="connections-meta">{description}</div>
                            {delegation.granted && lastUsed && (
                                <div className="connections-meta">Last acted for you {lastUsed}</div>
                            )}
                        </div>

                        <div className="connections-actions">
                            <button
                                type="button"
                                className={delegation.granted ? 'connections-cancel-button' : 'connections-connect-button'}
                                onClick={() => toggle(delegation)}
                                disabled={busyAgent === delegation.agent}
                            >
                                {delegation.granted ? 'Remove' : 'Allow'}
                            </button>
                        </div>
                    </div>
                );
            })}
        </section>
    );
};

export default ConnectedAgents;
