import PropTypes from 'prop-types';
import {StatsCard} from '../stats/StatsParts.jsx';
import {fieldsOf, formatBytes, formatMoment, listOf, numberOf, plural, textOf} from './cardContent.js';

const readable = (name) => name.replaceAll('_', ' ');

function NetworkUsageCard({content}) {
    const isApps = content.kind === 'apps';
    const rows = listOf(content.rows)
        .map((row) => ({...fieldsOf(row, ['name', 'detail']), bytes: numberOf(row.bytes) ?? 0, flows: numberOf(row.flows)}))
        .filter(({name, bytes}) => name && bytes > 0);
    const [from, to] = [content.from, content.to].map((at) => formatMoment(textOf(at)));

    if (rows.length === 0) {
        return null;
    }

    const most = Math.max(...rows.map(({bytes}) => bytes));

    return (
        <StatsCard title={textOf(content.title) || 'Network usage'} season={from && to ? `${from} – ${to}` : ''} testId="network-usage-card">
            <ol className="usage-rows">
                {rows.map(({name, detail, bytes, flows}, index) => (
                    <li key={index}>
                        <div className="card-heading">
                            <span className="card-name">{isApps ? readable(name) : name}</span>
                            <span className="stats-muted">{[isApps ? readable(detail) : detail !== name && detail, flows !== null && plural(flows, 'flow')].filter(Boolean).join(' · ')}</span>
                            <span className="card-aside">{formatBytes(bytes)}</span>
                        </div>
                        <span className="usage-bar" aria-hidden="true"><i style={{width: `${Math.max((bytes / most) * 100, 0.5)}%`}}/></span>
                    </li>
                ))}
            </ol>
            {content.truncated === true && <footer className="stats-card-footer">{`There are more ${isApps ? 'apps' : 'devices'}. These used the most.`}</footer>}
        </StatsCard>
    );
}

NetworkUsageCard.propTypes = {content: PropTypes.object.isRequired};

export default NetworkUsageCard;
