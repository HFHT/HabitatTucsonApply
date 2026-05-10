import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { getRegisteredUsersCollection } from '../shared/mongo';
import { sendVerificationEmail, TTL_MS } from '../shared/sendCode';

/**
 * Sign-in entry point.
 *
 *   - Looks up the email in `HomeBuyers.RegisteredUsers`.
 *   - If found, dispatches a fresh verification code and returns the
 *     `verificationId` so the client can call `verify-code`.
 *   - If not found, returns HTTP 404 so the UI can prompt the visitor to
 *     register first.
 *
 * @param {HttpRequest} request - Incoming HTTP request.
 * @param {InvocationContext} context - Function invocation context.
 * @returns {Promise<HttpResponseInit>} JSON response.
 */
export async function signIn(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  try {
    const { email, firstName } = (await request.json()) as {
      email?: string;
      firstName?: string;
    };

    if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
      return {
        status: 400,
        jsonBody: { success: false, message: 'A valid email address is required.' },
      };
    }

    const trimmedFirstName = (firstName ?? '').trim();
    // if (!trimmedFirstName) {
    //   return {
    //     status: 400,
    //     jsonBody: { success: false, message: 'First name is required.' },
    //   };
    // }

    const normalizedEmail = email.toLowerCase().trim();
    const users = await getRegisteredUsersCollection();
    const existingUser = await users.findOne({ email: normalizedEmail });

    if (!existingUser) {
      return {
        status: 404,
        jsonBody: {
          success: false,
          code: 'EMAIL_NOT_REGISTERED',
          message: 'This email is not registered. Please register first.',
        },
      };
    }

    const { verificationId, expiresAt } = await sendVerificationEmail(
      email,
      trimmedFirstName
    );
    
    return {
      status: 200,
      jsonBody: {
        success: true,
        message: 'Verification code sent',
        verificationId,
        expiresAt: expiresAt.getTime(),
        ttlSeconds: TTL_MS / 1000,
      },
    };
  } catch (error) {
    context.error('sign-in failed', error);
    return {
      status: 500,
      jsonBody: { success: false, message: 'Unable to start sign-in.' },
    };
  }
}

app.http('sign-in', {
  methods: ['POST'],
  route: 'auth/sign-in',
  authLevel: 'anonymous',
  handler: signIn,
});