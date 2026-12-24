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
            <h2 className="approval-card-title">{interrupt.message || elicitation.message}</h2>
            <div className="approval-card-choices">
                {options.map((option, index) => (
                    <button
                        key={option.value}
                        type="button"
                        className={`approval-card-button ${index === 0 ? 'approval-card-button-primary' : ''}`}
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
