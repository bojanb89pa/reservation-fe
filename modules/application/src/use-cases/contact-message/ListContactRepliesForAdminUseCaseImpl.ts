import type {
  ContactMessageRepository,
  ContactReply,
  ListContactRepliesForAdminUseCase,
} from '@fe/domain';

export class ListContactRepliesForAdminUseCaseImpl implements ListContactRepliesForAdminUseCase {
  constructor(private readonly contactMessageRepository: ContactMessageRepository) {}

  execute(messageId: string): Promise<ContactReply[]> {
    return this.contactMessageRepository.listRepliesForAdmin(messageId);
  }
}
