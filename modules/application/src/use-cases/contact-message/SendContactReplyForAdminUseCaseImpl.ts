import type {
  ContactMessageRepository,
  ContactReply,
  SendContactReplyCommand,
  SendContactReplyForAdminUseCase,
} from '@fe/domain';

export class SendContactReplyForAdminUseCaseImpl implements SendContactReplyForAdminUseCase {
  constructor(private readonly contactMessageRepository: ContactMessageRepository) {}

  /** Returns the stored reply for both `SENT` and `FAILED`; the caller branches on `deliveryStatus`. */
  execute(messageId: string, command: SendContactReplyCommand): Promise<ContactReply> {
    return this.contactMessageRepository.sendReplyForAdmin(messageId, command);
  }
}
