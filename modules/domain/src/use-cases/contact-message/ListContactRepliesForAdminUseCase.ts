import type { ContactReply } from '../../entities/ContactReply';

/** Oldest first, including `FAILED` replies. */
export interface ListContactRepliesForAdminUseCase {
  execute(messageId: string): Promise<ContactReply[]>;
}
