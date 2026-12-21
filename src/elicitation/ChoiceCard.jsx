import PropTypes from 'prop-types';
import { choiceInterruptOf } from './interrupts.js';

function ChoiceCard({ elicitation, onSubmit, submitting }) {
    const interrupt = choiceInterruptOf(elicitation);

    if (!interrupt) {
        return null;
    }

    const options = interrupt.options.choice;

    return (
        <div className="elicitation-container approval-card" data-testid="choice-card">
            <div className="elicitation-container-title">{interrupt.message || elicitation.message}</div>
            <div className="mt-2 flex flex-wrap items-center gap-3">
                {options.map((option, index) => (
                    <button
                        key={option.value}
                        type="button"
                        className={index === 0 ? 'elicitation-button-primary' : 'elicitation-button-secondary'}
                        onClick={() => onSubmit({ choice: option.value, interruptId: interrupt.id, action: 'accept' })}
                        disabled={submitting}
                    >
                        {option.label}
                    </button>
                ))}
            </div>
        </div>
    );
}

ChoiceCard.propTypes = {
    elicitation: PropTypes.shape({
        message: PropTypes.string,
        _meta: PropTypes.object,
    }).isRequired,
    onSubmit: PropTypes.func.isRequired,
    submitting: PropTypes.bool,
};

export default ChoiceCard;
