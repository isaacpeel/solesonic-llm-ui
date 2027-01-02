import {useState} from 'react';
import PropTypes from 'prop-types';
import {StatsCard} from '../stats/StatsParts.jsx';
import {Sources} from './CardParts.jsx';
import {formatAmount, listOf, numberOf, sourcesOf, textOf, textsOf, unitFor} from './cardContent.js';

const MAX_SERVINGS = 99;

function RecipeCard({content}) {
    const made = numberOf(content.servings);
    const [servings, setServings] = useState(made);
    const title = textOf(content.title);
    const steps = textsOf(content.steps);
    const tips = textsOf(content.tips);
    const ingredients = listOf(content.ingredients)
        .map(({amount, unit, item}) => ({amount: numberOf(amount), unit: textOf(unit), item: textOf(item)}))
        .filter(({item}) => item);

    if (!title || ingredients.length === 0 || steps.length === 0) {
        return null;
    }

    const scale = made ? servings / made : 1;

    return (
        <StatsCard title={title} season={textOf(content.time)} testId="recipe-card">
            <div className="card-section">
                <div className="card-heading">
                    <h4>Ingredients</h4>
                    {made && (
                        <div className="recipe-servings" role="group" aria-label="Servings">
                            <button type="button" aria-label="Fewer servings" disabled={servings <= 1} onClick={() => setServings(Math.max(1, servings - 1))}>−</button>
                            <span aria-live="polite">{`${formatAmount(servings)} ${servings === 1 ? 'serving' : 'servings'}`}</span>
                            <button type="button" aria-label="More servings" disabled={servings >= MAX_SERVINGS} onClick={() => setServings(servings + 1)}>+</button>
                        </div>
                    )}
                </div>
                <ul className="recipe-ingredients">
                    {ingredients.map(({amount, unit, item}, index) => (
                        <li key={index}>
                            <label>
                                <input type="checkbox"/>
                                <span>
                                    {amount !== null && <strong>{[formatAmount(amount * scale), unitFor(amount * scale, unit)].filter(Boolean).join(' ')} </strong>}
                                    {item}
                                </span>
                            </label>
                        </li>
                    ))}
                </ul>
            </div>
            <div className="card-section">
                <h4>Steps</h4>
                <ol className="card-steps">{steps.map((step, index) => <li key={index}>{step}</li>)}</ol>
                {scale !== 1 && <p className="stats-muted">Times and amounts in the steps are for {formatAmount(made)} servings.</p>}
            </div>
            {tips.length > 0 && (
                <div className="card-section">
                    <h4>Tips</h4>
                    <ul className="card-bullets">{tips.map((tip) => <li key={tip}>{tip}</li>)}</ul>
                </div>
            )}
            <div className="card-section"><Sources sources={sourcesOf(content)}/></div>
        </StatsCard>
    );
}

RecipeCard.propTypes = {content: PropTypes.object.isRequired};

export default RecipeCard;
