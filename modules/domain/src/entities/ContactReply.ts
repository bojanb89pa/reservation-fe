/** Delivery outcome of an admin reply email. Mirrors BE `ContactReplyDeliveryStatus`. */
export type ContactReplyDeliveryStatus = 'SENT' | 'FAILED';

/** Every `ContactReplyDeliveryStatus`. */
export const CONTACT_REPLY_DELIVERY_STATUSES: readonly ContactReplyDeliveryStatus[] = [
  'SENT',
  'FAILED',
];

/** BE upper limit on `body` of `POST /auth/admin/contact-messages/{id}/replies`. */
export const MAX_CONTACT_REPLY_BODY_LENGTH = 5000;

/** Language of the contact form UI; the BE localizes the reply email by it. */
export type ContactLanguage = 'sr' | 'en';

/** An admin reply to a contact message. Mirrors BE `ContactReplyResponse`. */
export interface ContactReply {
  id: string;
  body: string;
  /** UTC LocalDateTime, ISO. */
  sentAt: string;
  deliveryStatus: ContactReplyDeliveryStatus;
  /** Delivery error text when `deliveryStatus` is `FAILED`, otherwise `null`. */
  error: string | null;
}

/** Body of `POST /auth/admin/contact-messages/{id}/replies`. Mirrors BE `SendContactReplyRequest`. */
export interface SendContactReplyCommand {
  /** Required, not blank, max `MAX_CONTACT_REPLY_BODY_LENGTH`. */
  body: string;
}
