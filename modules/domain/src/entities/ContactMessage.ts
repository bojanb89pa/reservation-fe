import type { ContactLanguage } from './ContactReply';

/** Topic of a contact message, chosen by the sender. Mirrors BE `ContactCategory`. */
export type ContactCategory = 'GENERAL' | 'PRIVACY' | 'BUSINESS' | 'BUG';

/** Every `ContactCategory`, in the order the contact form offers them. */
export const CONTACT_CATEGORIES: readonly ContactCategory[] = [
  'GENERAL',
  'PRIVACY',
  'BUSINESS',
  'BUG',
];

/** Admin handling state of a contact message. Mirrors BE `ContactMessageStatus`. */
export type ContactMessageStatus = 'NEW' | 'ANSWERED' | 'ARCHIVED';

/** Every `ContactMessageStatus`, in the order the admin inbox filter offers them. */
export const CONTACT_MESSAGE_STATUSES: readonly ContactMessageStatus[] = [
  'NEW',
  'ANSWERED',
  'ARCHIVED',
];

/** BE limit on `name` of `POST /auth/contact`. */
export const MAX_CONTACT_NAME_LENGTH = 100;
/** BE lower limit on `message` of `POST /auth/contact`. */
export const MIN_CONTACT_MESSAGE_LENGTH = 10;
/** BE upper limit on `message` of `POST /auth/contact`. */
export const MAX_CONTACT_MESSAGE_LENGTH = 5000;
/** BE limit on `adminNote` of `PATCH /auth/admin/contact-messages/{id}`. */
export const MAX_CONTACT_ADMIN_NOTE_LENGTH = 5000;

/** A message sent through the contact form, as the admin sees it. Mirrors BE `ContactMessageResponse`. */
export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  category: ContactCategory;
  message: string;
  /** Sender's user id when they were signed in, otherwise `null`. */
  userId: string | null;
  status: ContactMessageStatus;
  /** ISO-8601; set when the message moves to `ANSWERED`. */
  answeredAt: string | null;
  /** Id of the admin who marked it answered — never an email. */
  answeredBy: string | null;
  adminNote: string | null;
  /** ISO-8601. */
  createdAt: string;
}

/** Body of `POST /auth/contact`. Mirrors BE `SubmitContactMessageRequest`. */
export interface SubmitContactMessageCommand {
  name: string;
  email: string;
  category: ContactCategory;
  message: string;
  /** Hidden anti-spam field; a real user leaves it empty. */
  honeypot?: string | null;
  /** UI language, so the reply email is localized. BE default `sr`; other values → 400. */
  language?: ContactLanguage | null;
}

/**
 * Body of `PATCH /auth/admin/contact-messages/{id}`. Mirrors BE
 * `UpdateContactMessageRequest`. An omitted field leaves the value unchanged;
 * an empty `adminNote` clears the note.
 */
export interface UpdateContactMessageCommand {
  status?: ContactMessageStatus | null;
  adminNote?: string | null;
}

/** Number of contact messages in one status. Mirrors BE `ContactMessageCountResponse`. */
export interface ContactMessageCount {
  status: ContactMessageStatus;
  count: number;
}
