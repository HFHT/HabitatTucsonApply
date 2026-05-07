import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { getRegisteredUsersCollection } from '../shared/mongo';

interface UpdateProgressBody {
    userId?: string;
    email?: string;
    step?: number | string;
}

/**
 * HTTP-triggered function that updates the `step` field on the user's
 * record in the `HomeBuyers.RegisteredUsers` collection.
 *
 * Request body (JSON):
 *   {
 *     "userId": "string",
 *     "email":  "string",
 *     "step":   number | string
 *   }
 *
 * Lookup is performed by `userId`. The `email` is accepted for logging /
 * future cross-validation but is not part of the filter.
 *
 * @param {HttpRequest} request - Incoming HTTP request.
 * @param {InvocationContext} context - Azure Functions invocation context.
 * @returns {Promise<HttpResponseInit>} HTTP response describing the result.
 */
export async function updateProgress(
    request: HttpRequest,
    context: InvocationContext
): Promise<HttpResponseInit> {
    context.log(`updateProgress invoked: ${request.method} ${request.url}`);

    // ---- Parse + validate body ------------------------------------------------
    let body: UpdateProgressBody;
    try {
        body = (await request.json()) as UpdateProgressBody;
    } catch {
        return { status: 400, jsonBody: { error: 'Invalid Request.' } };
    }

    const { userId, email, step } = body;

    if (!userId || typeof userId !== 'string') {
        return { status: 400, jsonBody: { error: '`userId` is required and must be a string.' } };
    }
    if (!email || typeof email !== 'string') {
        return { status: 400, jsonBody: { error: '`email` is required and must be a string.' } };
    }
    if (step === undefined || step === null || (typeof step !== 'number' && typeof step !== 'string')) {
        return {
            status: 400,
            jsonBody: { error: '`step` is required and must be a number or string.' },
        };
    }

    // ---- Update Mongo ---------------------------------------------------------
    try {
        const users = await getRegisteredUsersCollection();

        const result = await users.updateOne(
            { userId },
            { $set: { step, updatedAt: new Date() } }
        );

        if (result.matchedCount === 0) {
            context.warn(`No RegisteredUsers record found for userId=${userId} (email=${email}).`);
            return {
                status: 404,
                jsonBody: { error: `No user found for userId '${userId}'.` },
            };
        }

        context.log(
            `Updated step for userId=${userId} (email=${email}) -> step=${String(step)} ` +
            `(matched=${result.matchedCount}, modified=${result.modifiedCount}).`
        );

        return {
            status: 200,
            jsonBody: {
                success: true,
                userId,
                email,
                step,
                matchedCount: result.matchedCount,
                modifiedCount: result.modifiedCount,
            },
        };
    } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error';
        context.error(`updateProgress failed: ${message}`);
        return {
            status: 500,
            jsonBody: { error: 'Internal server error while updating progress.' },
        };
    }
}

app.http('update-progress', {
    methods: ['POST'],
    route: 'auth/update-progress',
    authLevel: 'anonymous',
    handler: updateProgress,
});