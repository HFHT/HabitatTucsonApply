import { EmailClient, EmailMessage } from '@azure/communication-email';
import { getEmailTemplatesCollection } from './mongo';

/** Shape of an email-template document in `Settings._Emails`. */
export interface EmailTemplate {
  name: string;
  subject: string;
  body: string;       // HTML
  bodyText: string;   // plain text
  /**
   * Literal tokens in `subject` / `body` / `bodyText` that will be
   * replaced at render time. Callers supply a value for each token.
   */
  placeholders: string[];
  isActive: boolean;
  version?: number;
}

/** Result of rendering a template against a value map. */
export interface RenderedEmailContent {
  subject: string;
  html: string;
  plainText: string;
}

/** ACS Email client. Reused across invocations. */
const emailClient = new EmailClient(process.env.AzureCommunications ?? '');

/** Short in-process cache so we don't query Mongo on every send. */
const TEMPLATE_CACHE_TTL_MS = 5 * 60 * 1000;
const templateCache = new Map<string, { template: EmailTemplate; cachedAt: number }>();

/**
 * Loads an active email template from `Settings._Emails` by `name`.
 *
 * @param {string} name - Unique template name.
 * @returns {Promise<EmailTemplate>} The template document.
 */
export async function getEmailTemplate(name: string): Promise<EmailTemplate> {
  const cached = templateCache.get(name);
  if (cached && Date.now() - cached.cachedAt < TEMPLATE_CACHE_TTL_MS) {
    return cached.template;
  }

  const collection = await getEmailTemplatesCollection();
  const doc = await collection.findOne({ name, isActive: true });

  if (!doc) {
    throw new Error(`Email template not found or inactive: "${name}"`);
  }

  const template: EmailTemplate = {
    name: doc.name,
    subject: doc.subject ?? '',
    body: doc.body ?? '',
    bodyText: doc.bodyText ?? '',
    placeholders: Array.isArray(doc.placeholders) ? doc.placeholders : [],
    isActive: !!doc.isActive,
    version: doc.version,
  };

  templateCache.set(name, { template, cachedAt: Date.now() });
  return template;
}

/**
 * Replaces every occurrence of each declared placeholder token with the
 * value supplied in `values`. Tokens with no corresponding value are
 * left untouched.
 *
 * @param {string} text - Source text.
 * @param {string[]} placeholders - Tokens declared on the template.
 * @param {Record<string,string>} values - Token → replacement map.
 * @returns {string} Text with substitutions applied.
 */
function applyPlaceholders(
  text: string,
  placeholders: string[],
  values: Record<string, string>
): string {
  let result = text;
  for (const token of placeholders) {
    if (Object.prototype.hasOwnProperty.call(values, token)) {
      result = result.split(token).join(values[token]);
    }
  }
  return result;
}

/**
 * Loads a template and substitutes its declared placeholders.
 *
 * @param {string} name - Template name.
 * @param {Record<string,string>} values - Token → replacement map.
 * @returns {Promise<RenderedEmailContent>} Subject, html, and plain text.
 */
export async function renderEmailTemplate(
  name: string,
  values: Record<string, string>
): Promise<RenderedEmailContent> {
  const template = await getEmailTemplate(name);

  return {
    subject: applyPlaceholders(template.subject, template.placeholders, values),
    html: applyPlaceholders(template.body, template.placeholders, values),
    plainText: applyPlaceholders(template.bodyText, template.placeholders, values),
  };
}

/**
 * Renders a template and dispatches it via Azure Communication Services.
 *
 * @param {string} templateName - Template name in `Settings._Emails`.
 * @param {string} recipient - Destination email address.
 * @param {Record<string,string>} values - Placeholder substitutions.
 * @returns {Promise<void>} Resolves once ACS reports the send is complete.
 */
export async function sendTemplatedEmail(
  templateName: string,
  recipient: string,
  values: Record<string, string>
): Promise<void> {
  const rendered = await renderEmailTemplate(templateName, values);

  const message: EmailMessage = {
    senderAddress: process.env.AzureEmailSender ?? '',
    recipients: { to: [{ address: recipient }] },
    content: {
      subject: rendered.subject,
      plainText: rendered.plainText,
      html: rendered.html,
    },
  };

  const poller = await emailClient.beginSend(message);
  await poller.pollUntilDone();
}

/** Clears the in-process template cache (useful for tests / hot reload). */
export function clearEmailTemplateCache(): void {
  templateCache.clear();
}