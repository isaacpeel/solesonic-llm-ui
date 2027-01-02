import PropTypes from 'prop-types';
import {StatsCard} from '../stats/StatsParts.jsx';
import {ExternalLink, InlineCode, Notes} from './CardParts.jsx';
import {fieldsOf, listOf, numberOf, plural, textsOf, urlOf} from './cardContent.js';

function CodeReviewCard({content}) {
    const {repository, title, commit, summary} = fieldsOf(content, ['repository', 'title', 'commit', 'summary']);
    const number = numberOf(content.number);
    const findings = listOf(content.findings).map((finding) => fieldsOf(finding, ['file', 'problem', 'why'])).filter(({problem}) => problem);

    if (number === null || !title) {
        return null;
    }

    return (
        <StatsCard title={`Review of #${number}`} season={findings.length > 0 ? plural(findings.length, 'finding') : 'No findings'} testId="code-review-card">
            <div className="card-section">
                <ExternalLink className="card-name" url={urlOf(content.url)}>{title}</ExternalLink>
                <div className="card-meta">{[repository, commit && `Commit ${commit}`].filter(Boolean).map((text) => <span key={text}>{text}</span>)}</div>
                {summary && <p><InlineCode text={summary}/></p>}
            </div>
            {findings.length > 0 && (
                <ol className="card-list review-findings">
                    {findings.map(({file, problem, why}, index) => (
                        <li key={index}>
                            {file && <code className="review-file">{file}</code>}
                            <p><strong><InlineCode text={problem}/></strong></p>
                            {why && <p><InlineCode text={why}/></p>}
                        </li>
                    ))}
                </ol>
            )}
            <Notes notes={textsOf(content.notes)}/>
        </StatsCard>
    );
}

CodeReviewCard.propTypes = {content: PropTypes.object.isRequired};

export default CodeReviewCard;
