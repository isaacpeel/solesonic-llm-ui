import {useState} from 'react';
import PropTypes from 'prop-types';
import {StatsCard} from '../stats/StatsParts.jsx';
import {ExternalLink} from './CardParts.jsx';
import {fieldsOf, listOf, numberOf, plural, textOf, textsOf, urlOf} from './cardContent.js';

export const JOBS_COMMAND = 'jobs';

const INTERESTED = 'Interested';
const NOT_INTERESTED = 'Not interested';

function JobsCard({content, onReply, busy = false}) {
    const [answers, setAnswers] = useState({});
    const jobs = listOf(content.jobs)
        .map((job) => ({
            ...fieldsOf(job, ['title', 'company', 'size', 'location', 'mode', 'salary']),
            number: numberOf(job.number), url: urlOf(job.url), why: textsOf(job.why), updated: job.updated === true,
        }))
        .filter(({number, title}) => number !== null && title);
    const question = textOf(content.question);

    if (jobs.length === 0) {
        return null;
    }

    const answer = (number, text) => {
        setAnswers((previous) => ({...previous, [number]: text}));
        onReply(`${text} in #${number}`);
    };

    return (
        <StatsCard title={textOf(content.title) || 'New jobs'} season={plural(jobs.length, 'job')} testId="jobs-card">
            <ol className="card-list">
                {jobs.map(({number, title, url, company, size, location, mode, salary, why, updated}) => (
                    <li key={number}>
                        <div className="card-heading">
                            <span className="stats-muted">{`#${number}`}</span>
                            <ExternalLink className="card-name" url={url}>{title}</ExternalLink>
                            {updated && <span className="card-pill">From your updated criteria</span>}
                        </div>
                        <div>{[company, size].filter(Boolean).join(', ')}</div>
                        <div className="card-meta">
                            {[location || 'Location not stated', mode, salary && `Salary: ${salary}`].filter(Boolean).map((text) => <span key={text}>{text}</span>)}
                        </div>
                        {why.length > 0 && <p><span className="stats-muted">Why: </span>{why.join('; ')}</p>}
                        {onReply && (
                            <div className="job-actions" role="group" aria-label={`Your answer to ${title}`}>
                                {[INTERESTED, NOT_INTERESTED].map((text) => (
                                    <button type="button" key={text} aria-pressed={answers[number] === text} disabled={busy} onClick={() => answer(number, text)}>{text}</button>
                                ))}
                            </div>
                        )}
                    </li>
                ))}
            </ol>
            {question && <footer className="stats-card-footer"><strong>One question: </strong>{question} Reply here.</footer>}
        </StatsCard>
    );
}

JobsCard.propTypes = {content: PropTypes.object.isRequired, onReply: PropTypes.func, busy: PropTypes.bool};

export default JobsCard;
