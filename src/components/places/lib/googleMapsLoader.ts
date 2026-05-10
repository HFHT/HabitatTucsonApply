/**
 * Configuration accepted by the Google Maps JS API inline bootstrap loader.
 *
 * @see https://developers.google.com/maps/documentation/javascript/load-maps-js-api#dynamic-library-import
 */
export interface GoogleMapsBootstrapConfig {
    /** Google Maps API key. */
    key: string;
    /** API version, e.g. `"weekly"`, `"quarterly"`, or a pinned version. */
    v?: string;
    /** Optional language code, e.g. `"en"`. */
    language?: string;
    /** Optional region code, e.g. `"US"`. */
    region?: string;
    /** Optional auth referrer policy. */
    authReferrerPolicy?: string;
    /** Loading strategy; `"async"` is recommended. */
    loading?: 'async';
}

let bootstrapped = false;
let loadPromise: Promise<void> | null = null;

/**
 * Lazily injects Google Maps' inline bootstrap loader so that
 * `google.maps.importLibrary(name)` becomes available.
 *
 * Safe to call multiple times — only one `<script>` tag is ever appended.
 *
 * @param {GoogleMapsBootstrapConfig} config - Loader configuration.
 * @returns {Promise<void>} Resolves once the core Maps script has loaded.
 */
export function loadGoogleMaps(
    config: GoogleMapsBootstrapConfig
): Promise<void> {
    if (loadPromise) return loadPromise;

    if (typeof window === 'undefined') {
        return Promise.reject(new Error('Google Maps requires a browser.'));
    }

    // Runtime check — the official @types declares importLibrary as always
    // present, but it isn't until the bootstrap script has been injected.
    const existing = (window as unknown as {
        google?: { maps?: { importLibrary?: unknown } };
    }).google?.maps?.importLibrary;

    if (typeof existing === 'function') {
        bootstrapped = true;
        loadPromise = Promise.resolve();
        return loadPromise;
    }

    if (bootstrapped) {
        loadPromise = Promise.resolve();
        return loadPromise;
    }
    bootstrapped = true;

    loadPromise = new Promise<void>((resolve, reject) => {
        const CALLBACK = '__ib__';
        const w = window as unknown as { google?: typeof google };
        const g = (w.google ??= {} as typeof google);
        const maps = (g.maps ??= {} as typeof google.maps);

        const params = new URLSearchParams();
        (Object.keys(config) as (keyof GoogleMapsBootstrapConfig)[]).forEach(
            (k) => {
                const value = config[k];
                if (value === undefined) return;
                // camelCase → snake_case (matches Google's loader)
                const snake = String(k).replace(
                    /[A-Z]/g,
                    (t) => '_' + t[0].toLowerCase()
                );
                params.set(snake, String(value));
            }
        );
        params.set('callback', `google.maps.${CALLBACK}`);

        const script = document.createElement('script');
        script.src = `https://maps.googleapis.com/maps/api/js?${params}`;
        script.async = true;
        script.nonce =
            document.querySelector<HTMLScriptElement>('script[nonce]')?.nonce ?? '';
        script.onerror = () =>
            reject(new Error('The Google Maps JavaScript API could not load.'));

        // The Maps loader calls this once `importLibrary` is ready.
        (maps as unknown as Record<string, () => void>)[CALLBACK] = () => resolve();

        document.head.appendChild(script);
    });

    return loadPromise;
}