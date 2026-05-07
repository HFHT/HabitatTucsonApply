import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { randomUUID } from 'crypto';
import {
  getRegistrationsCollection,
  getRegisteredUsersCollection,
} from '../shared/mongo';

/**
 * Finalises registration / sign-in by ensuring the verified email exists in
 * `HomeBuyers.RegisteredUsers`, then returning the canonical user document
 * (including any `primary` profile that has been previously saved).
 *
 * @param {HttpRequest} request - Incoming HTTP request.
 * @param {InvocationContext} context - Function invocation context.
 * @returns {Promise<HttpResponseInit>} JSON response with the user record.
 */
export async function register(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  try {
    const { email, verificationId } = (await request.json()) as {
      email?: string;
      verificationId?: string;
    };

    if (!email || !verificationId) {
      return {
        status: 400,
        jsonBody: { success: false, message: 'email and verificationId are required.' },
      };
    }

    const normalizedEmail = email.toLowerCase().trim();

    const verifications = await getRegistrationsCollection();
    const record = await verifications.findOne({ verificationId });

    if (!record || !record.verified || record.email !== normalizedEmail) {
      return {
        status: 400,
        jsonBody: { success: false, message: 'Email has not been verified.' },
      };
    }

    const users = await getRegisteredUsersCollection();
    const existingUser = await users.findOne({ email: normalizedEmail });

    let userId: string;
    if (existingUser) {
      userId = existingUser.userId as string;
      await users.updateOne(
        { email: normalizedEmail },
        { $set: { lastVerifiedAt: new Date() } }
      );
    } else {
      userId = randomUUID();
      await users.insertOne({
        userId,
        email: normalizedEmail,
        registeredAt: new Date(),
        lastVerifiedAt: new Date(),
      });
    }

    await verifications.updateOne(
      { verificationId },
      {
        $set: {
          userId,
          expiresAt: new Date('9999-12-31T23:59:59Z'),
        },
      }
    );

    // Return the full, canonical user record.
    const user = await users.findOne(
      { userId },
      { projection: { _id: 0 } }
    );

    return {
      status: 200,
      jsonBody: user,
    };
  } catch (error) {
    context.error('register failed', error);
    return {
      status: 500,
      jsonBody: { success: false, message: 'Unable to complete registration.' },
    };
  }
}

app.http('register', {
  methods: ['POST'],
  route: 'auth/register',
  authLevel: 'anonymous',
  handler: register,
});