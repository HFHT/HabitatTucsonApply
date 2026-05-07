import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { getRegisteredUsersCollection } from '../shared/mongo';

/**
 * Place / address payload as captured by the Google new Places API.
 */
interface PrimaryAddress {
  placeId: string;
  formattedAddress: string;
  displayName?: string;
  location?: { lat: number; lng: number };
  addressComponents?: Array<{
    longText: string;
    shortText: string;
    types: string[];
  }>;
}

/**
 * Primary profile payload stored on a `RegisteredUsers` document.
 */
interface PrimaryInfo {
  name: { first: string; last: string };
  address: PrimaryAddress | null;
  phoneNumbers: string[];
  emailAddress: string;
}

/**
 * Updates the `primary` property of a RegisteredUsers document.
 *
 * Request body:
 *   {
 *     "userId": "<uuid>",
 *     "primary": { name, address, phoneNumbers, emailAddress }
 *   }
 *
 * @param {HttpRequest} request - Incoming HTTP request.
 * @param {InvocationContext} context - Function invocation context.
 * @returns {Promise<HttpResponseInit>} The updated user document.
 */
export async function updatePrimary(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  try {
    const { userId, primary } = (await request.json()) as {
      userId?: string;
      primary?: PrimaryInfo;
    };

    if (!userId || !primary) {
      return {
        status: 400,
        jsonBody: { success: false, message: 'userId and primary are required.' },
      };
    }

    const firstName = primary.name?.first?.trim();
    const lastName = primary.name?.last?.trim();
    const emailAddress = primary.emailAddress?.toLowerCase().trim();

    if (!firstName || !lastName) {
      return {
        status: 400,
        jsonBody: { success: false, message: 'First and last name are required.' },
      };
    }

    if (!emailAddress || !/^\S+@\S+\.\S+$/.test(emailAddress)) {
      return {
        status: 400,
        jsonBody: { success: false, message: 'A valid email address is required.' },
      };
    }

    const cleanPhones = (primary.phoneNumbers ?? [])
      .map((p) => p.trim())
      .filter((p) => p.length > 0);

    const sanitizedPrimary: PrimaryInfo = {
      name: { first: firstName, last: lastName },
      address: primary.address ?? null,
      phoneNumbers: cleanPhones,
      emailAddress,
    };

    const users = await getRegisteredUsersCollection();
    const result = await users.findOneAndUpdate(
      { userId },
      { $set: { primary: sanitizedPrimary, updatedAt: new Date() } },
      { returnDocument: 'after', projection: { _id: 0 } }
    );

    if (!result) {
      return {
        status: 404,
        jsonBody: { success: false, message: 'User not found.' },
      };
    }

    return {
      status: 200,
      jsonBody: result,
    };
  } catch (error) {
    context.error('update-primary failed', error);
    return {
      status: 500,
      jsonBody: { success: false, message: 'Unable to update profile.' },
    };
  }
}

app.http('update-primary', {
  methods: ['POST'],
  route: 'auth/update-primary',
  authLevel: 'anonymous',
  handler: updatePrimary,
});