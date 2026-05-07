import type { ProgressStep } from '../types/progress';

/** Payload sent to `POST /auth/updateProgress`. */
export interface UpdateProgressPayload {
    /** Authenticated user's id. */
    userId: string;
    /** Authenticated user's email. */
    email: string;
    /** The current 0-based progress step. */
    step: ProgressStep;
}

/** Successful response shape from `POST /auth/updateProgress`. */
export interface UpdateProgressResponse {
    ok: boolean;
}

/**
 * Persists the user's current onboarding progress step to the backend.
 *
 * Fires `POST /auth/updateProgress` with `{ userId, email, step }`.
 * Errors are thrown to the caller so they can decide whether to surface
 * them — the App-level wrapper logs and swallows them so a network
 * blip never breaks the UI flow.
 *
 * @param {UpdateProgressPayload} payload - Progress payload.
 * @param {AbortSignal} [signal] - Optional abort signal.
 * @returns {Promise<UpdateProgressResponse>} The parsed response body.
 * @throws {Error} If the request fails or the server returns a non-2xx status.
 */
export async function updateProgress(
    payload: UpdateProgressPayload,
): Promise<UpdateProgressResponse> {
    const response = await fetch(
        `${import.meta.env.VITE_AZURE_HOS_API}/auth/update-progress`,
        {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(payload),
        });

    if (!response.ok) {
        const text = await response.text().catch(() => '');
        throw new Error(
            `updateProgress failed: ${response.status} ${response.statusText}${text ? ` – ${text}` : ''
            }`
        );
    }

    // Tolerate empty bodies.
    const contentType = response.headers.get('content-type') ?? '';
    if (contentType.includes('application/json')) {
        return (await response.json()) as UpdateProgressResponse;
    }
    return { ok: true };
}