import type { ContactReply, SendContactReplyCommand } from '../../entities/ContactReply';

/**
 * Resolves with the stored reply for BOTH outcomes (201); the caller tells them
 * apart by `deliveryStatus`. On `SENT` the message becomes `ANSWERED`.
 */
export interface SendContactReplyForAdminUseCase {
  execute(messageId: string, command: SendContactReplyCommand): Promise<ContactReply>;
}
