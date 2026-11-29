import type {
  ContactMessageCount,
  ContactMessageRepository,
  ContactMessageStatus,
  CountContactMessagesForAdminUseCase,
} from '@fe/domain';

export class CountContactMessagesForAdminUseCaseImpl implements CountContactMessagesForAdminUseCase {
  constructor(private readonly contactMessageRepository: ContactMessageRepository) {}

  execute(status: ContactMessageStatus): Promise<ContactMessageCount> {
    return this.contactMessageRepository.countForAdmin(status);
  }
}
