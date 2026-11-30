import { DomainError } from './DomainError';

/** BE message keys of the contact message endpoints. */
export enum ContactMessageErrorCode {
  /** 404 on `GET|PATCH /auth/admin/contact-messages/{id}` and `GET|POST .../{id}/replies`. */
  NOT_FOUND = 'error.contact_message.not_found',
  /** 429 on `POST /auth/contact`: too many messages from the sender's IP address. */
  RATE_LIMIT_EXCEEDED = 'error.contact_message.rate_limit_exceeded',
}

/**
 * `POST /auth/contact` answered 429: the sender's IP address sent too many
 * messages. `message` is the localized text from the backend, if any.
 */
export class ContactMessageRateLimitError extends DomainError {
  constructor(message: string = ContactMessageErrorCode.RATE_LIMIT_EXCEEDED) {
    super(message, ContactMessageErrorCode.RATE_LIMIT_EXCEEDED);
    this.name = 'ContactMessageRateLimitError';
  }
}
