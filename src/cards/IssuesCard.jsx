import PropTypes from 'prop-types';
import {StatsCard} from '../stats/StatsParts.jsx';
import {ExternalLink} from './CardParts.jsx';
import {fieldsOf, formatCount, formatDay, listOf, numberOf, plural, textOf, urlOf} from './cardContent.js';

function IssuesCard({content}) {
    const issues = listOf(content.issues)
        .map((issue) => ({...fieldsOf(issue, ['key', 'summary', 'status', 'assignee', 'issueType', 'priority', 'updated']), url: urlOf(issue.url)}))
        .filter(({key}) => key);
    const first = numberOf(content.first) ?? 1;
    const total = numberOf(content.total);
    const jql = textOf(content.jql);

    if (issues.length === 0) {
        return null;
    }

    const isPart = first > 1 || (total !== null && total > issues.length);
    const range = `${formatCount(first)}–${formatCount(first + issues.length - 1)}`;

    return (
        <StatsCard title={textOf(content.title) || 'Issues'} season={isPart ? `${range}${total === null ? '' : ` of ${formatCount(total)}`}` : plural(issues.length, 'issue')} testId="issues-card">
            <ul className="card-list">
                {issues.map(({key, url, summary, status, assignee, issueType, priority, updated}) => (
                    <li key={key}>
                        <div className="card-heading">
                            <ExternalLink className="issue-key" url={url}>{key}</ExternalLink>
                            <span className="card-name">{summary || '(no summary)'}</span>
                            {status && <span className="card-pill card-aside">{status}</span>}
                        </div>
                        <div className="card-meta">
                            {[issueType, priority, assignee || 'Unassigned', formatDay(updated) && `Updated ${formatDay(updated, {month: 'short', day: 'numeric'})}`]
                                .filter(Boolean)
                                .map((text) => <span key={text}>{text}</span>)}
                        </div>
                    </li>
                ))}
            </ul>
            {jql && <footer className="stats-card-footer"><code>{jql}</code></footer>}
        </StatsCard>
    );
}

IssuesCard.propTypes = {content: PropTypes.object.isRequired};

export default IssuesCard;
