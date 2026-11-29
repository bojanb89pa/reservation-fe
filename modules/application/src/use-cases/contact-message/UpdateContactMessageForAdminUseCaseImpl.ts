import type {
  ContactMessage,
  ContactMessageRepository,
  UpdateContactMessageCommand,
  UpdateContactMessageForAdminUseCase,
} from '@fe/domain';

export class UpdateContactMessageForAdminUseCaseImpl implements UpdateContactMessageForAdminUseCase {
  constructor(private readonly contactMessageRepository: ContactMessageRepository) {}

  execute(id: string, command: UpdateContactMessageCommand): Promise<ContactMessage> {
    return this.contactMessageRepository.updateForAdmin(id, command);
  }
}
