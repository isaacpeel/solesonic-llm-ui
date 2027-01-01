import {useId, useState} from 'react';
import PropTypes from 'prop-types';
import {ChevronDownIcon, MapPinIcon, TrophyIcon, TvIcon} from '@heroicons/react/24/outline';
import useGameDetails from '../hooks/useGameDetails.js';
import GameDetails from './GameDetails.jsx';
import {firstGames, LIVE, OVER, previewRequest, scheduleOf, UPCOMING, updatedAt, updatedGame} from './scheduleGames.js';
import './ScheduleCard.css';

const COLLAPSED_GAMES = 6;

function Team({team, side, isOver}) {
    return (
        <div className="schedule-team" data-result={isOver && team.score ? (team.winner ? 'won' : 'lost') : undefined}>
            <span className="schedule-badge" style={team.badge} aria-hidden="true">{team.abbreviation}</span>
            <span className="schedule-team-name">
                <span className="schedule-sr-only">{`${side}: `}</span>
                {team.name}
            </span>
            {team.record && <span className="schedule-team-record">{team.record}</span>}
            {team.score && (
                <span className="schedule-team-score">
                    {team.score}
                    {isOver && team.winner && <span className="schedule-sr-only"> (won)</span>}
                </span>
            )}
        </div>
    );
}

function Detail({icon: Icon, label, text}) {
    return (
        <span className="schedule-detail">
            <Icon aria-hidden="true"/>
            <span><span className="schedule-sr-only">{`${label}: `}</span>{text}</span>
        </span>
    );
}

function Game({game: shownGame, isLive: isCardLive, timeZone, open, onToggle, onPreview, previewBusy}) {
    const detailsId = useId();
    const {details, failed, retry} = useGameDetails(shownGame.id, open);
    const isCurrent = !!details && (open || details.phase !== LIVE);
    const game = isCurrent ? updatedGame(shownGame, details) : shownGame;
    const isLive = isCurrent || isCardLive;
    const isOver = game.phase === OVER;
    const showsTime = game.phase === UPCOMING && !game.status;

    return (
        <li className="schedule-game" data-phase={game.phase}>
            <div className="schedule-game-row">
                <div className="schedule-when">
                    {game.phase === LIVE && isLive && <span className="schedule-live">Live</span>}
                    <span className={showsTime ? 'schedule-time' : 'schedule-status'}>
                        {showsTime ? game.time : game.status || game.time}
                    </span>
                </div>
                <div className="schedule-game-body">
                    <Team team={game.away} side="Away" isOver={isOver}/>
                    <Team team={game.home} side="Home" isOver={isOver}/>
                    {(game.broadcasts.length > 0 || game.venue || game.note) && (
                        <div className="schedule-details">
                            {!isOver && game.broadcasts.length > 0 && <Detail icon={TvIcon} label="Watch on" text={game.broadcasts.join(', ')}/>}
                            {game.venue && <Detail icon={MapPinIcon} label="Arena" text={game.venue}/>}
                            {game.note && <Detail icon={TrophyIcon} label="Note" text={game.note}/>}
                        </div>
                    )}
                </div>
                <button
                    type="button"
                    className="schedule-toggle"
                    aria-expanded={open}
                    aria-controls={open ? detailsId : undefined}
                    aria-label={`Details of ${game.away.name} at ${game.home.name}`}
                    onClick={onToggle}
                >
                    <ChevronDownIcon aria-hidden="true"/>
                </button>
            </div>
            {open && (
                <GameDetails
                    id={detailsId}
                    details={details}
                    updated={details ? updatedAt(details, timeZone) : ''}
                    failed={failed}
                    onRetry={retry}
                    onPreview={onPreview ? () => onPreview(previewRequest(game)) : undefined}
                    previewBusy={previewBusy}
                />
            )}
        </li>
    );
}

function ScheduleCard({content, onPreviewGame, previewBusy = false}) {
    const titleId = useId();
    const [expanded, setExpanded] = useState(false);
    const [openGameId, setOpenGameId] = useState(null);
    const {title, timeZone, zone, days, total, isLive, scoresAsOf} = scheduleOf(content);

    if (total === 0) {
        return null;
    }

    const isCollapsible = total > COLLAPSED_GAMES + 1;
    const shownDays = isCollapsible && !expanded ? firstGames(days, COLLAPSED_GAMES) : days;

    return (
        <section className="schedule-card" aria-labelledby={titleId} data-testid="schedule-card">
            <header className="schedule-card-header">
                <h3 id={titleId}>{title}</h3>
                <span className="schedule-card-count">{`${total} ${total === 1 ? 'game' : 'games'}${zone ? ` · ${zone}` : ''}`}</span>
            </header>

            {shownDays.map(({day, label, isToday, games}) => (
                <div className="schedule-day" key={day}>
                    <h4 className="schedule-day-title">
                        {label}
                        {isToday && <span className="schedule-pill">Today</span>}
                    </h4>
                    <ul className="schedule-games">
                        {games.map((game) => (
                            <Game
                                key={game.id}
                                game={game}
                                isLive={isLive}
                                timeZone={timeZone}
                                open={openGameId === game.id}
                                onToggle={() => setOpenGameId(openGameId === game.id ? null : game.id)}
                                onPreview={onPreviewGame}
                                previewBusy={previewBusy}
                            />
                        ))}
                    </ul>
                </div>
            ))}

            {isCollapsible && (
                <button type="button" className="schedule-card-more" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
                    {expanded ? 'Show fewer' : `Show all ${total} games`}
                </button>
            )}
            {scoresAsOf && <footer className="schedule-card-footer">{`Scores as of ${scoresAsOf}`}</footer>}
        </section>
    );
}

const teamShape = PropTypes.shape({
    abbreviation: PropTypes.string.isRequired,
    name: PropTypes.string.isRequired,
    record: PropTypes.string.isRequired,
    badge: PropTypes.object,
    score: PropTypes.string.isRequired,
    winner: PropTypes.bool.isRequired,
});

Team.propTypes = {
    team: teamShape.isRequired,
    side: PropTypes.string.isRequired,
    isOver: PropTypes.bool.isRequired,
};

Detail.propTypes = {
    icon: PropTypes.elementType.isRequired,
    label: PropTypes.string.isRequired,
    text: PropTypes.string.isRequired,
};

Game.propTypes = {
    game: PropTypes.shape({
        id: PropTypes.string.isRequired,
        phase: PropTypes.oneOf([UPCOMING, LIVE, OVER]).isRequired,
        time: PropTypes.string.isRequired,
        status: PropTypes.string.isRequired,
        away: teamShape.isRequired,
        home: teamShape.isRequired,
        venue: PropTypes.string.isRequired,
        broadcasts: PropTypes.arrayOf(PropTypes.string).isRequired,
        note: PropTypes.string.isRequired,
    }).isRequired,
    isLive: PropTypes.bool.isRequired,
    timeZone: PropTypes.string.isRequired,
    open: PropTypes.bool.isRequired,
    onToggle: PropTypes.func.isRequired,
    onPreview: PropTypes.func,
    previewBusy: PropTypes.bool,
};

ScheduleCard.propTypes = {
    content: PropTypes.shape({
        title: PropTypes.string,
        timeZone: PropTypes.string,
        asOf: PropTypes.string,
        games: PropTypes.array,
    }).isRequired,
    onPreviewGame: PropTypes.func,
    previewBusy: PropTypes.bool,
};

export default ScheduleCard;
