import PropTypes from 'prop-types';
import './ProgressBar.css';

export const clampPercent = (percent) => (typeof percent === 'number' && Number.isFinite(percent)
    ? Math.max(0, Math.min(100, Math.round(percent)))
    : null);

function ProgressBar({percent, label}) {
    const shownPercent = clampPercent(percent);

    return (
        <div className="progress-bar">
            {label && (
                <div className="progress-bar-label">
                    <span className="progress-bar-label-text">{label}</span>
                    {shownPercent !== null && <span className="progress-bar-percent">{shownPercent}%</span>}
                </div>
            )}
            <div
                className="progress-bar-track"
                role="progressbar"
                aria-label={label || 'Progress'}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={shownPercent ?? undefined}
            >
                <div
                    className={`progress-bar-fill${shownPercent === null ? ' progress-bar-fill--indeterminate' : ''}`}
                    style={shownPercent === null ? undefined : {width: `${shownPercent}%`}}
                />
            </div>
        </div>
    );
}

ProgressBar.propTypes = {
    percent: PropTypes.number,
    label: PropTypes.string,
};

export default ProgressBar;
