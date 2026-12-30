import useReloadOnNewBuild from './useReloadOnNewBuild.js';
import '../connection/ConnectionBanner.css';

function ReloadOnNewBuild() {
    const {updateReady, reloadNow} = useReloadOnNewBuild();

    if (!updateReady) {
        return null;
    }

    return (
        <div className="connection-banner" role="status">
            A new version is ready.
            <button type="button" onClick={reloadNow}>Reload</button>
        </div>
    );
}

export default ReloadOnNewBuild;
