import PropTypes from 'prop-types';
import {StatsCard} from '../stats/StatsParts.jsx';
import {ExternalLink, Notes} from './CardParts.jsx';
import {fieldsOf, listOf, numberOf, plural, textOf, textsOf, urlOf} from './cardContent.js';

function openedOn(created) {
    const date = new Date(created);

    return Number.isNaN(date.getTime()) ? '' : `Opened ${date.toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric'})}`;
}

function PullRequestsCard({content}) {
    const pulls = listOf(content.pullRequests)
        .map((pull) => ({...fieldsOf(pull, ['repository', 'title', 'author', 'state', 'review', 'created']), number: numberOf(pull.number), url: urlOf(pull.url)}))
        .filter(({number, title}) => number !== null && title);
    const repositories = [...new Set(pulls.map(({repository}) => repository))];

    if (pulls.length === 0) {
        return null;
    }

    return (
        <StatsCard title={textOf(content.title) || 'Pull requests'} season={pulls.length > 1 ? plural(pulls.length, 'pull request') : ''} testId="pull-requests-card">
            {repositories.map((repository) => (
                <div className="card-group" key={repository}>
                    {repository && <h4>{repository}</h4>}
                    <ul className="card-list">
                        {pulls.filter((pull) => pull.repository === repository).map(({number, title, author, state, review, created, url}) => (
                            <li key={number}>
                                <div className="card-heading">
                                    <ExternalLink className="issue-key" url={url}>{`#${number}`}</ExternalLink>
                                    <span className="card-name">{title}</span>
                                    {state && <span className="card-pill card-aside">{state}</span>}
                                </div>
                                <div className="card-meta">
                                    {[author && `By ${author}`, review && `Review: ${review}`, created && openedOn(created)].filter(Boolean)
                                        .map((text) => <span key={text}>{text}</span>)}
                                </div>
                            </li>
                        ))}
                    </ul>
                </div>
            ))}
            <Notes notes={textsOf(content.notes)}/>
        </StatsCard>
    );
}

PullRequestsCard.propTypes = {content: PropTypes.object.isRequired};

export default PullRequestsCard;
