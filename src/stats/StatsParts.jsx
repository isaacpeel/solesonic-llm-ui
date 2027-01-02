import {useId} from 'react';
import PropTypes from 'prop-types';
import './StatsCard.css';

const LOWER_IS_BETTER = ['TO'];
const NOT_COMPARED = ['MIN', 'GP'];

export function StatsCard({title, season, testId, children}) {
    const titleId = useId();

    return (
        <section className="stats-card" aria-labelledby={titleId} data-testid={testId}>
            <header className="stats-card-header">
                <h3 id={titleId}>{title}</h3>
                {season && <span className="stats-muted">{season}</span>}
            </header>
            {children}
        </section>
    );
}

export function TeamBadge({team}) {
    return <span className="stats-badge" style={team.badge} title={team.name}>{team.abbreviation}</span>;
}

export function Switch({label, options, chosen, onChoose}) {
    return (
        <div className="stats-switch" role="group" aria-label={label}>
            {options.map((option, index) => (
                <button type="button" key={option} aria-pressed={index === chosen} onClick={() => onChoose(index)}>{option}</button>
            ))}
        </div>
    );
}

export function StatTiles({stats}) {
    return (
        <dl className="stats-tiles">
            {stats.map(({label, name, value, career}) => (
                <div className="stats-tile" key={label}>
                    <dt><abbr title={name}>{label}</abbr></dt>
                    <dd className="stats-tile-value">{value}</dd>
                    {career && <dd className="stats-muted">{`Career ${career}`}</dd>}
                </div>
            ))}
        </dl>
    );
}

function bestOf(label, values) {
    const numbers = values.map(Number.parseFloat).filter((value) => !Number.isNaN(value));

    if (NOT_COMPARED.includes(label) || new Set(numbers).size < 2) {
        return null;
    }

    return LOWER_IS_BETTER.includes(label) ? Math.min(...numbers) : Math.max(...numbers);
}

export function StatComparison({sides}) {
    const rows = [...new Map(sides.flatMap(({stats}) => stats).map((stat) => [stat.label, stat])).values()]
        .map(({label, name}) => {
            const values = sides.map(({stats}) => stats.find((stat) => stat.label === label)?.value ?? '–');

            return {label, name, values, best: bestOf(label, values)};
        });

    return (
        <div className="stats-scroll">
            <table className="stats-table stats-comparison">
                <thead>
                    <tr>
                        <th scope="col"><span className="stats-sr-only">Statistic</span></th>
                        {sides.map(({key, name, detail, team}) => (
                            <th scope="col" key={key}>
                                <TeamBadge team={team}/>
                                <span className="stats-side-name">{name}</span>
                                {detail && <span className="stats-muted">{detail}</span>}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {rows.map(({label, name, values, best}) => (
                        <tr key={label}>
                            <th scope="row">{name || label}</th>
                            {values.map((value, index) => {
                                const isBest = best !== null && Number.parseFloat(value) === best;

                                return (
                                    <td key={sides[index].key} data-best={isBest || undefined}>
                                        {value}
                                        {isBest && <span className="stats-sr-only"> (best)</span>}
                                    </td>
                                );
                            })}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

export const teamShape = PropTypes.shape({
    abbreviation: PropTypes.string.isRequired,
    name: PropTypes.string.isRequired,
    badge: PropTypes.object,
});

const statsShape = PropTypes.arrayOf(PropTypes.shape({
    label: PropTypes.string.isRequired,
    name: PropTypes.string.isRequired,
    value: PropTypes.string.isRequired,
    career: PropTypes.string,
}));

StatsCard.propTypes = {
    title: PropTypes.string.isRequired,
    season: PropTypes.string.isRequired,
    testId: PropTypes.string.isRequired,
    children: PropTypes.node.isRequired,
};

TeamBadge.propTypes = {team: teamShape.isRequired};

Switch.propTypes = {
    label: PropTypes.string.isRequired,
    options: PropTypes.arrayOf(PropTypes.string).isRequired,
    chosen: PropTypes.number.isRequired,
    onChoose: PropTypes.func.isRequired,
};

StatTiles.propTypes = {stats: statsShape.isRequired};

StatComparison.propTypes = {
    sides: PropTypes.arrayOf(PropTypes.shape({
        key: PropTypes.string.isRequired,
        name: PropTypes.string.isRequired,
        detail: PropTypes.string,
        team: teamShape.isRequired,
        stats: statsShape.isRequired,
    })).isRequired,
};
