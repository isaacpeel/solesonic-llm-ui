import {useEffect, useState} from "react";
import {toast} from "react-toastify";
import log from "loglevel";

import userPreferencesService from "../../service/UserPreferencesService.js";

const InterestSuggestionsSetting = () => {
    const [enabled, setEnabled] = useState(null);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        let current = true;

        userPreferencesService.get()
            .then((preferences) => {
                if (current) {
                    setEnabled(preferences?.interestSuggestionsInChat !== false);
                }
            })
            .catch((caughtError) => {
                log.warn('[InterestSuggestionsSetting] Could not load preferences', caughtError);
            });

        return () => {
            current = false;
        };
    }, []);

    const handleToggle = async () => {
        const next = !enabled;

        setEnabled(next);
        setSaving(true);

        try {
            await userPreferencesService.patch({interestSuggestionsInChat: next});
        } catch (caughtError) {
            log.error('[InterestSuggestionsSetting] Could not save the preference', caughtError);
            setEnabled(!next);
            toast.error("Couldn't save your preference.");
        } finally {
            setSaving(false);
        }
    };

    if (enabled === null) {
        return null;
    }

    return (
        <label className="interest-suggestions-toggle">
            <input type="checkbox" checked={enabled} disabled={saving} onChange={() => void handleToggle()}/>
            <span>Suggest interests during chats</span>
        </label>
    );
};

export default InterestSuggestionsSetting;
