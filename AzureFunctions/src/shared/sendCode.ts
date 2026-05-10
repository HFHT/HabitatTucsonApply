// import { EmailClient, EmailMessage } from '@azure/communication-email';
// import { randomInt, randomUUID } from 'crypto';
// import { getRegistrationsCollection } from './mongo';
// import { hashCode } from './codeHash';

// /** ACS Email client. Reused across invocations. */
// const emailClient = new EmailClient(process.env.AzureCommunications ?? '');

// /** Lifetime of a verification code in milliseconds (10 minutes). */
// export const TTL_MS = 10 * 60 * 1000;

// /**
//  * Result of a verification-code dispatch.
//  */
// export interface SendCodeResult {
//   verificationId: string;
//   expiresAt: Date;
// }

// /**
//  * Generates a 6-digit code, persists a hashed copy to MongoDB and emails
//  * the plaintext code to the supplied recipient via Azure Communication
//  * Services.
//  *
//  * @param {string} email - Recipient email address.
//  * @returns {Promise<SendCodeResult>} The verification id and expiry timestamp.
//  */
// export async function sendVerificationEmail(email: string): Promise<SendCodeResult> {
//   const code = randomInt(100000, 1_000_000).toString();
//   const verificationId = randomUUID();
//   const now = new Date();
//   const expiresAt = new Date(now.getTime() + TTL_MS);
//   const normalizedEmail = email.toLowerCase().trim();

//   const collection = await getRegistrationsCollection();
//   await collection.insertOne({
//     verificationId,
//     email: normalizedEmail,
//     codeHash: hashCode(code),
//     createdAt: now,
//     expiresAt,
//     verified: false,
//     attempts: 0,
//   });

//   const message: EmailMessage = {
//     senderAddress: process.env.AzureEmailSender ?? '',
//     recipients: { to: [{ address: normalizedEmail }] },
//     content: {
//       subject: 'Your verification code',
//       plainText: `Your verification code is ${code}. It expires in 10 minutes.`,
//       html: `<p>Your verification code is <b>${code}</b>.</p><p>It expires in 10 minutes.</p>`,
//     },
//   };

//   const poller = await emailClient.beginSend(message);
//   await poller.pollUntilDone();

//   return { verificationId, expiresAt };
// }

import { randomInt, randomUUID } from 'crypto';
import { getRegistrationsCollection } from './mongo';
import { hashCode } from './codeHash';
import { sendTemplatedEmail } from './emailTemplates';

/** Lifetime of a verification code in milliseconds (10 minutes). */
export const TTL_MS = 10 * 60 * 1000;

/** Template name in `Settings._Emails`. */
const VERIFICATION_TEMPLATE = 'apply-for-home-email';

/**
 * Result of a verification-code dispatch.
 */
export interface SendCodeResult {
  verificationId: string;
  expiresAt: Date;
}

/**
 * Generates a 6-digit code, persists a hashed copy to MongoDB and emails
 * the plaintext code to the supplied recipient using the
 * `apply-for-home-email` template stored in `Settings._Emails`.
 *
 * Placeholder substitutions:
 *  - `{{code}}`      → the freshly generated verification code
 *  - `{{firstName}}` → the recipient's first name (from the caller)
 *
 * @param {string} email - Recipient email address.
 * @param {string} firstName - Recipient's first name (used for greeting).
 * @returns {Promise<SendCodeResult>} The verification id and expiry timestamp.
 */
export async function sendVerificationEmail(
  email: string,
  firstName: string
): Promise<SendCodeResult> {
  const code = randomInt(100000, 1_000_000).toString();
  const verificationId = randomUUID();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + TTL_MS);
  const normalizedEmail = email.toLowerCase().trim();
  const normalizedFirstName = firstName.trim();

  const collection = await getRegistrationsCollection();
  await collection.insertOne({
    verificationId,
    email: normalizedEmail,
    firstName: normalizedFirstName,
    codeHash: hashCode(code),
    createdAt: now,
    expiresAt,
    verified: false,
    attempts: 0,
  });

  await sendTemplatedEmail(VERIFICATION_TEMPLATE, normalizedEmail, {
    '{{firstName}}': normalizedFirstName,
    '{{code}}': code,
  });

  return { verificationId, expiresAt };
}