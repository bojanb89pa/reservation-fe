import type {
  ContactMessage,
  ContactMessageRepository,
  GetContactMessageForAdminUseCase,
} from '@fe/domain';

export class GetContactMessageForAdminUseCaseImpl implements GetContactMessageForAdminUseCase {
  constructor(private readonly contactMessageRepository: ContactMessageRepository) {}

  execute(id: string): Promise<ContactMessage> {
    return this.contactMessageRepository.getByIdForAdmin(id);
  }
}
