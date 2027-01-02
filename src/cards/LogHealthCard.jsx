import PropTypes from 'prop-types';
import {StatsCard} from '../stats/StatsParts.jsx';
import {formatCount, formatMoment, listOf, numberOf, textOf} from './cardContent.js';

function LogHealthCard({content}) {
    const services = listOf(content.services)
        .map(({service, records, errors, warnings, lastRecord}) => ({
            service: textOf(service), records: numberOf(records) ?? 0, errors: numberOf(errors) ?? 0, warnings: numberOf(warnings) ?? 0,
            last: formatMoment(textOf(lastRecord)),
        }))
        .filter(({service}) => service)
        .sort((first, second) => second.errors - first.errors || second.warnings - first.warnings || first.service.localeCompare(second.service));
    const restarts = listOf(content.restarts).map(({at, service}) => ({at: formatMoment(textOf(at)), service: textOf(service)})).filter(({service}) => service);

    if (services.length === 0) {
        return null;
    }

    return (
        <StatsCard title={textOf(content.title) || 'Service health'} season="" testId="log-health-card">
            <div className="stats-scroll" role="region" aria-label="Services" tabIndex={0}>
                <table className="stats-table">
                    <thead>
                        <tr>
                            <th scope="col">Service</th>
                            <th scope="col">Errors</th>
                            <th scope="col">Warnings</th>
                            <th scope="col">Records</th>
                            <th scope="col">Last record</th>
                        </tr>
                    </thead>
                    <tbody>
                        {services.map(({service, records, errors, warnings, last}) => (
                            <tr key={service}>
                                <th scope="row">{service}</th>
                                <td data-level={errors > 0 ? 'error' : undefined}>{formatCount(errors)}</td>
                                <td data-level={warnings > 0 ? 'warning' : undefined}>{formatCount(warnings)}</td>
                                <td>{formatCount(records)}</td>
                                <td>{last}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            {restarts.length > 0 && (
                <div className="card-section">
                    <h4>Restarts</h4>
                    <ul className="itinerary-items">
                        {restarts.map(({at, service}, index) => <li key={index}><span className="stats-muted">{at}</span><span>{service}</span></li>)}
                    </ul>
                </div>
            )}
        </StatsCard>
    );
}

LogHealthCard.propTypes = {content: PropTypes.object.isRequired};

export default LogHealthCard;
