import {useEffect, useState} from "react";
import {Link} from "react-router";
import log from "loglevel";

import interestService, {
    AGENT_CADENCES,
    AGENT_LIMIT_REACHED_CODE,
    DEFAULT_CADENCE,
    NOT_PERMITTED_CODE,
    OFFER_EXPIRED_CODE,
    OFFER_WITHDRAWN_CODE,
} from "../service/InterestService.js";
import "./InlineInterestOffer.css";

export const FAILURE_VISIBLE_MILLISECONDS = 5000;

const VIEWS = {
    ASK: 'ask',
    CHOOSE: 'choose',
    SUBSCRIBED: 'subscribed',
    FAILED: 'failed',
};

const FAILURE_MESSAGES = {
    [AGENT_LIMIT_REACHED_CODE]: "You're already following as many interests as you can.",
    [NOT_PERMITTED_CODE]: "Your account can't follow news yet.",
    [OFFER_EXPIRED_CODE]: 'This suggestion has expired.',
    [OFFER_WITHDRAWN_CODE]: 'This suggestion is no longer available.',
};

const failureMessage = (caughtError) => FAILURE_MESSAGES[caughtError?.code] ?? "Couldn't subscribe. Please try again later.";

const InlineInterestOffer = ({offer, onRemove, failureVisibleMilliseconds = FAILURE_VISIBLE_MILLISECONDS}) => {
    const [view, setView] = useState(VIEWS.ASK);
    const [cadence, setCadence] = useState(DEFAULT_CADENCE);
    const [saving, setSaving] = useState(false);
    const [failure, setFailure] = useState(null);

    useEffect(() => {
        if (view !== VIEWS.FAILED) {
            return undefined;
        }

        const timer = setTimeout(onRemove, failureVisibleMilliseconds);

        return () => clearTimeout(timer);
    }, [view, onRemove, failureVisibleMilliseconds]);

    const handleNo = () => {
        onRemove();

        interestService.declineOffer(offer.id).catch((caughtError) => {
            log.warn('[InlineInterestOffer] Could not decline the interest offer', caughtError);
        });
    };

    const handleSubscribe = async () => {
        setSaving(true);

        try {
            await interestService.acceptOffer(offer.id, cadence);
            setView(VIEWS.SUBSCRIBED);
        } catch (caughtError) {
            log.warn('[InlineInterestOffer] Could not accept the interest offer', caughtError);
            setFailure(failureMessage(caughtError));
            setView(VIEWS.FAILED);
        } finally {
            setSaving(false);
        }
    };

    if (view === VIEWS.SUBSCRIBED) {
        return (
            <div className="inline-interest-offer" role="status">
                <span className="inline-interest-offer-text">Subscribed to <strong>{offer.label}</strong></span>
                <Link className="inline-interest-offer-link" to="/settings/interests">Manage</Link>
            </div>
        );
    }

    if (view === VIEWS.FAILED) {
        return (
            <div className="inline-interest-offer" role="status">
                <span className="inline-interest-offer-text">{failure}</span>
            </div>
        );
    }

    if (view === VIEWS.CHOOSE) {
        return (
            <div className="inline-interest-offer inline-interest-offer--choose" role="group" aria-label={`Updates about ${offer.label}`}>
                <span className="inline-interest-offer-text">How often should I update you about <strong>{offer.label}</strong>?</span>
                <div className="inline-interest-offer-cadences" role="radiogroup" aria-label="How often">
                    {AGENT_CADENCES.map(({value, label}) => (
                        <label key={value} className="inline-interest-offer-cadence">
                            <input
                                type="radio"
                                name={`interest-cadence-${offer.id}`}
                                value={value}
                                checked={cadence === value}
                                disabled={saving}
                                onChange={() => setCadence(value)}
                            />
                            <span>{label}</span>
                        </label>
                    ))}
                </div>
                <div className="inline-interest-offer-actions">
                    <button type="button" className="inline-interest-offer-button inline-interest-offer-button--primary"
                            disabled={saving} onClick={() => void handleSubscribe()}>
                        {saving ? 'Subscribing…' : 'Subscribe'}
                    </button>
                    <button type="button" className="inline-interest-offer-button" disabled={saving}
                            onClick={() => setView(VIEWS.ASK)}>
                        Cancel
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="inline-interest-offer" role="group" aria-label="Suggestion">
            <span className="inline-interest-offer-text">Would you like to be updated about <strong>{offer.label}</strong>?</span>
            <div className="inline-interest-offer-actions">
                <button type="button" className="inline-interest-offer-button inline-interest-offer-button--primary"
                        onClick={() => setView(VIEWS.CHOOSE)}>
                    Yes
                </button>
                <button type="button" className="inline-interest-offer-button" onClick={handleNo}>
                    No
                </button>
            </div>
        </div>
    );
};

export default InlineInterestOffer;
