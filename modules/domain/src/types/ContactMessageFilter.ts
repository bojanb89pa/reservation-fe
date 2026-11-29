import type { ContactMessageStatus } from '../entities/ContactMessage';

/** Filter of the admin contact message list; no `status` lists every message. */
export interface ContactMessageFilter {
  status?: ContactMessageStatus;
}
