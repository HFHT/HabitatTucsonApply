// import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
// import { sendVerificationEmail, TTL_MS } from '../shared/sendCode';

// /**
//  * Issues a verification code for a registration (new or returning) email.
//  * Existence in `RegisteredUsers` is checked at the `register` step, so this
//  * handler unconditionally sends a code.
//  *
//  * @param {HttpRequest} request - Incoming HTTP request.
//  * @param {InvocationContext} context - Function invocation context.
//  * @returns {Promise<HttpResponseInit>} JSON response.
//  */
// export async function sendVerification(
//   request: HttpRequest,
//   context: InvocationContext
// ): Promise<HttpResponseInit> {
//   try {
//     const { email } = (await request.json()) as { email?: string };

//     if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
//       return {
//         status: 400,
//         jsonBody: { success: false, message: 'A valid email address is required.' },
//       };
//     }

//     const { verificationId, expiresAt } = await sendVerificationEmail(email);

//     return {
//       status: 200,
//       jsonBody: {
//         success: true,
//         message: 'Verification code sent',
//         verificationId,
//         expiresAt: expiresAt.getTime(),
//         ttlSeconds: TTL_MS / 1000,
//       },
//     };
//   } catch (error) {
//     context.error('send-verification failed', error);
//     return {
//       status: 500,
//       jsonBody: { success: false, message: 'Unable to send verification code.' },
//     };
//   }
// }

// app.http('send-verification', {
//   methods: ['POST'],
//   route: 'auth/send-verification',
//   authLevel: 'anonymous',
//   handler: sendVerification,
// });

import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { sendVerificationEmail, TTL_MS } from '../shared/sendCode';

/**
 * Issues a verification code for a registration (new or returning) email.
 * Existence in `RegisteredUsers` is checked at the `register` step, so this
 * handler unconditionally sends a code.
 *
 * @param {HttpRequest} request - Incoming HTTP request. Body: `{ email, firstName }`.
 * @param {InvocationContext} context - Function invocation context.
 * @returns {Promise<HttpResponseInit>} JSON response.
 */
export async function sendVerification(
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
    context.error('send-verification failed', error);
    return {
      status: 500,
      jsonBody: { success: false, message: 'Unable to send verification code.' },
    };
  }
}

app.http('send-verification', {
  methods: ['POST'],
  route: 'auth/send-verification',
  authLevel: 'anonymous',
  handler: sendVerification,
});