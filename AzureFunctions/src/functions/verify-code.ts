import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { getRegistrationsCollection } from '../shared/mongo';
import { hashCode, safeEqualHash } from '../shared/codeHash';

/** Maximum allowed verification attempts per record. */
const MAX_ATTEMPTS = 5;

/** Window granted to the /register call after successful verification. */
const POST_VERIFY_GRACE_MS = 5 * 60 * 1000;

/**
 * Azure Function that validates a verification code against the
 * `HomeBuyers.Registrations` MongoDB collection.
 *
 * Behaviour:
 *   - Returns 400 if the record is missing, expired, or already verified.
 *   - Increments an attempt counter on every wrong code; after MAX_ATTEMPTS
 *     the record is marked expired so a new code must be requested.
 *   - On success, marks the record `verified` and extends `expiresAt` by
 *     POST_VERIFY_GRACE_MS so the subsequent /register call can find it.
 *
 * Request body:
 *   { "verificationId": "<uuid>", "code": "123456" }
 *
 * @param {HttpRequest} request - Incoming HTTP request.
 * @param {InvocationContext} context - Function invocation context.
 * @returns {Promise<HttpResponseInit>} JSON response.
 */
export async function verifyCode(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  try {
    const { verificationId, code } = (await request.json()) as {
      verificationId?: string;
      code?: string;
    };

    if (!verificationId || !code || !/^\d{6}$/.test(code)) {
      return {
        status: 400,
        jsonBody: { success: false, message: 'verificationId and 6-digit code are required.' },
      };
    }

    const collection = await getRegistrationsCollection();
    const record = await collection.findOne({ verificationId });

    if (!record) {
      return {
        status: 400,
        jsonBody: { success: false, message: 'Invalid verification request.' },
      };
    }

    if (record.verified) {
      return {
        status: 400,
        jsonBody: { success: false, message: 'This code has already been used.' },
      };
    }

    if (record.expiresAt.getTime() <= Date.now()) {
      return {
        status: 400,
        jsonBody: { success: false, message: 'Verification code has expired.' },
      };
    }

    if (record.attempts >= MAX_ATTEMPTS) {
      await collection.updateOne(
        { verificationId },
        { $set: { expiresAt: new Date() } }
      );
      return {
        status: 429,
        jsonBody: {
          success: false,
          message: 'Too many incorrect attempts. Please request a new code.',
        },
      };
    }

    const isMatch = safeEqualHash(record.codeHash, hashCode(code));

    if (!isMatch) {
      await collection.updateOne(
        { verificationId },
        { $inc: { attempts: 1 } }
      );
      return {
        status: 400,
        jsonBody: { success: false, message: 'Invalid verification code.' },
      };
    }

    const verifiedAt = new Date();
    await collection.updateOne(
      { verificationId },
      {
        $set: {
          verified: true,
          verifiedAt,
          expiresAt: new Date(verifiedAt.getTime() + POST_VERIFY_GRACE_MS),
        },
      }
    );

    return {
      status: 200,
      jsonBody: { success: true, message: 'Email verified.' },
    };
  } catch (error) {
    context.error('verify-code failed', error);
    return {
      status: 500,
      jsonBody: { success: false, message: 'Unable to verify code.' },
    };
  }
}

app.http('verify-code', {
  methods: ['POST'],
  route: 'auth/verify-code',
  authLevel: 'anonymous',
  handler: verifyCode,
});