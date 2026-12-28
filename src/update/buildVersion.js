export const VERSION_URL = '/version.json';
export const CURRENT_BUILD_ID = import.meta.env.VITE_BUILD_ID ?? null;

export async function fetchLatestBuildId(fetchImpl = fetch) {
    try {
        const response = await fetchImpl(VERSION_URL, {cache: 'no-store', credentials: 'omit'});

        if (!response.ok) {
            return null;
        }

        const body = await response.json();

        return typeof body?.buildId === 'string' && body.buildId ? body.buildId : null;
    } catch {
        return null;
    }
}
