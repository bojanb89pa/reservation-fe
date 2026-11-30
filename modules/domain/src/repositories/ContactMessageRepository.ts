import type {
  ContactMessage,
  ContactMessageCount,
  ContactMessageStatus,
  SubmitContactMessageCommand,
  UpdateContactMessageCommand,
} from '../entities/ContactMessage';
import type { ContactReply, SendContactReplyCommand } from '../entities/ContactReply';
import type { ContactMessageFilter } from '../types/ContactMessageFilter';
import type { PageRequest, PageResponse } from '../types/Page';

export interface ContactMessageRepository {
  /** Public; works signed out. Resolves also when the BE silently drops a honeypot submission. */
  submit(command: SubmitContactMessageCommand): Promise<void>;
  /** Admin only; newest first. */
  listForAdmin(
    filter: ContactMessageFilter,
    pageRequest: PageRequest,
  ): Promise<PageResponse<ContactMessage>>;
  /** Admin only. */
  countForAdmin(status: ContactMessageStatus): Promise<ContactMessageCount>;
  /** Admin only. */
  getByIdForAdmin(id: string): Promise<ContactMessage>;
  /** Admin only. */
  updateForAdmin(id: string, command: UpdateContactMessageCommand): Promise<ContactMessage>;
  /** Admin only. Resolves for `SENT` and `FAILED` alike; check `deliveryStatus`. */
  sendReplyForAdmin(id: string, command: SendContactReplyCommand): Promise<ContactReply>;
  /** Admin only; oldest first, including `FAILED`. */
  listRepliesForAdmin(id: string): Promise<ContactReply[]>;
}
