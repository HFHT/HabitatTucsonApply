/**
 * @file Email verification service. Calls a backend that wraps Azure
 * Communication Services Email and persists records in MongoDB
 * (`HomeBuyers.Registrations`).
 */

import type { PrimaryInfo, RegisteredUser } from "../../../types/user";

/**
 * Response shape from the verification API.
 */
export interface VerificationResponse {
  success: boolean;
  message: string;
  verificationId?: string;
  /** Unix epoch (ms) when the code expires. Returned by send-verification. */
  expiresAt?: number;
  /** Lifetime of the code in seconds. Returned by send-verification. */
  ttlSeconds?: number;
}

/**
 * Sends a verification code to the supplied email address.
 *
 * @param {string} email - The recipient email address.
 * @returns {Promise<VerificationResponse>} The result of the send operation.
 */
export async function sendVerificationCode(email: string): Promise<VerificationResponse> {
  const response = await fetch( `${import.meta.env.VITE_AZURE_HOS_API}/auth/send-verification`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });

  if (!response.ok) {
    throw new Error(`Failed to send verification code: ${response.statusText}`);
  }

  return (await response.json()) as VerificationResponse;
}

/**
 * Verifies the code provided by the user against the stored record.
 *
 * @param {string} verificationId - The id returned from sendVerificationCode.
 * @param {string} code - The 6-digit code entered by the user.
 * @returns {Promise<VerificationResponse>} The result of the verification.
 */
export async function verifyCode(
  verificationId: string,
  code: string
): Promise<VerificationResponse> {
  const response = await fetch( `${import.meta.env.VITE_AZURE_HOS_API}/auth/verify-code`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ verificationId, code }),
  });

  if (!response.ok) {
    throw new Error(`Verification failed: ${response.statusText}`);
  }

  return (await response.json()) as VerificationResponse;
}

/**
 * Error code returned by the backend when the email is not present in
 * the `RegisteredUsers` collection.
 */
export const EMAIL_NOT_REGISTERED = 'EMAIL_NOT_REGISTERED';

/**
 * Initiates the sign-in flow for an existing user.
 *
 * Resolves with `success: false` and `code === EMAIL_NOT_REGISTERED` when
 * the email is unknown to the backend, allowing the UI to surface a clear
 * "please register first" message.
 *
 * @param {string} email - The email address attempting to sign in.
 * @returns {Promise<VerificationResponse & { code?: string }>} The result.
 */
export async function sendSignInCode(
  email: string
): Promise<VerificationResponse & { code?: string }> {
  const response = await fetch(
    `${import.meta.env.VITE_AZURE_HOS_API}/auth/sign-in`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    }
  );

  const data = (await response.json()) as VerificationResponse & { code?: string };

  if (response.status === 404) {
    return { ...data, success: false };
  }
  if (!response.ok) {
    throw new Error(data.message || `Sign-in failed: ${response.statusText}`);
  }
  return data;
}


/**
 * Completes registration after the email is verified. The backend returns
 * the full `RegisteredUsers` document — `primary` will be undefined for
 * users who have not yet filled in their profile.
 *
 * @param {string} email - The verified email address.
 * @param {string} verificationId - The verification id used to verify the email.
 * @returns {Promise<RegisteredUser>} The canonical user document.
 */
export async function registerUser(
  email: string,
  verificationId: string
): Promise<RegisteredUser> {
  const response = await fetch(`${import.meta.env.VITE_AZURE_HOS_API}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, verificationId }),
  });

  if (!response.ok) {
    throw new Error(`Registration failed: ${response.statusText}`);
  }

  return (await response.json()) as RegisteredUser;
}

/**
 * Completes sign-in after the verification code has been validated. Reuses
 * the idempotent `register` endpoint — the backend returns the existing
 * RegisteredUsers document.
 *
 * @param {string} email - The verified email address.
 * @param {string} verificationId - The verification id from sendSignInCode.
 * @returns {Promise<RegisteredUser>} The canonical user document.
 */
export async function completeSignIn(
  email: string,
  verificationId: string
): Promise<RegisteredUser> {
  return registerUser(email, verificationId);
}

/**
 * Persists the user's `primary` profile.
 *
 * @param {string} userId - The owning user's id.
 * @param {PrimaryInfo} primary - The profile payload to save.
 * @returns {Promise<RegisteredUser>} The updated user document.
 */
export async function updatePrimary(
  userId: string,
  primary: PrimaryInfo
): Promise<RegisteredUser> {
  const response = await fetch(
    `${import.meta.env.VITE_AZURE_HOS_API}/auth/update-primary`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, primary }),
    }
  );

  if (!response.ok) {
    throw new Error(`Failed to save profile: ${response.statusText}`);
  }
  return (await response.json()) as RegisteredUser;
}