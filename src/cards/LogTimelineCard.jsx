import {useState} from 'react';
import PropTypes from 'prop-types';
import {StatsCard} from '../stats/StatsParts.jsx';
import {formatCount, formatMoment, listOf, numberOf, plural, textOf, textsOf} from './cardContent.js';

const DAY_LABEL = {month: 'short', day: 'numeric'};
const TIME_LABEL = {hour: 'numeric', minute: '2-digit'};
const FULL_LABEL = {...DAY_LABEL, ...TIME_LABEL};
const DENSE = 60;
const GRID_STEPS = [1, 2, 5, 10];

function roundUp(value) {
    const power = 10 ** Math.floor(Math.log10(value));

    return power * GRID_STEPS.find((step) => step * power >= value);
}

function LogTimelineCard({content}) {
    const [chosen, setChosen] = useState(null);
    const isDaily = content.bucket === 'day';
    const points = listOf(content.points)
        .map(({at, errors, warnings}) => ({at: textOf(at), errors: numberOf(errors) ?? 0, warnings: numberOf(warnings) ?? 0}))
        .filter(({at}) => formatMoment(at));
    const services = textsOf(content.services);

    if (points.length < 2) {
        return null;
    }

    const labelOf = ({at}) => formatMoment(at, isDaily ? DAY_LABEL : FULL_LABEL);
    const sameDay = points[0].at.slice(0, 10) === points.at(-1).at.slice(0, 10);
    const tickOf = ({at}) => formatMoment(at, isDaily ? DAY_LABEL : sameDay ? TIME_LABEL : FULL_LABEL);
    const top = roundUp(Math.max(1, ...points.map(({errors, warnings}) => errors + warnings)));
    const total = (name) => points.reduce((sum, point) => sum + point[name], 0);
    const shown = chosen === null ? null : points[Math.min(chosen, points.length - 1)];
    const heightOf = (value) => `${(value / top) * 100}%`;

    const pick = (event) => {
        const {left, width} = event.currentTarget.getBoundingClientRect();

        setChosen(Math.max(0, Math.min(points.length - 1, Math.floor(((event.clientX - left) / width) * points.length))));
    };

    const move = (event) => {
        const step = {ArrowLeft: -1, ArrowRight: 1}[event.key];

        if (step) {
            event.preventDefault();
            setChosen(Math.max(0, Math.min(points.length - 1, (chosen ?? (step > 0 ? -1 : points.length)) + step)));
        }
    };

    return (
        <StatsCard title={textOf(content.title) || 'Errors and warnings'} season={services.length === 1 ? services[0] : services.length > 1 ? `${services.length} services` : ''} testId="log-timeline-card">
            <div className="card-section">
                <div className="timeline-legend" role="status">
                    <span><i data-level="error"/>{plural(shown ? shown.errors : total('errors'), 'error')}</span>
                    <span><i data-level="warning"/>{plural(shown ? shown.warnings : total('warnings'), 'warning')}</span>
                    <span className="stats-muted">{shown ? labelOf(shown) : 'In all'}</span>
                </div>
                <div className="timeline-plot">
                    <span className="timeline-scale" aria-hidden="true">{formatCount(top)}</span>
                    <div
                        className="timeline-bars"
                        data-dense={points.length > DENSE || undefined}
                        role="img"
                        aria-label={`${plural(total('errors'), 'error')} and ${plural(total('warnings'), 'warning')} from ${labelOf(points[0])} to ${labelOf(points.at(-1))}. Use the arrow keys to read each bar.`}
                        tabIndex={0}
                        onPointerMove={pick}
                        onPointerDown={pick}
                        onPointerLeave={() => setChosen(null)}
                        onBlur={() => setChosen(null)}
                        onKeyDown={move}
                    >
                        {points.map((point, index) => (
                            <span className="timeline-bar" key={point.at} data-chosen={index === chosen || undefined}>
                                {point.warnings > 0 && <i data-level="warning" style={{height: heightOf(point.warnings)}}/>}
                                {point.errors > 0 && <i data-level="error" style={{height: heightOf(point.errors)}}/>}
                            </span>
                        ))}
                    </div>
                </div>
                <div className="timeline-ticks" aria-hidden="true"><span>{tickOf(points[0])}</span><span>{tickOf(points.at(-1))}</span></div>
                <details className="card-details">
                    <summary>Show as a table</summary>
                    <table className="stats-table">
                        <thead><tr><th scope="col">Time</th><th scope="col">Errors</th><th scope="col">Warnings</th></tr></thead>
                        <tbody>
                            {points.map((point) => (
                                <tr key={point.at}><th scope="row">{labelOf(point)}</th><td>{formatCount(point.errors)}</td><td>{formatCount(point.warnings)}</td></tr>
                            ))}
                        </tbody>
                    </table>
                </details>
            </div>
        </StatsCard>
    );
}

LogTimelineCard.propTypes = {content: PropTypes.object.isRequired};

export default LogTimelineCard;
