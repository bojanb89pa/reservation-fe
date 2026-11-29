import type {
  ContactMessage,
  ContactMessageFilter,
  ContactMessageRepository,
  ListContactMessagesForAdminUseCase,
  PageRequest,
  PageResponse,
} from '@fe/domain';

export class ListContactMessagesForAdminUseCaseImpl implements ListContactMessagesForAdminUseCase {
  constructor(private readonly contactMessageRepository: ContactMessageRepository) {}

  execute(
    filter: ContactMessageFilter,
    pageRequest: PageRequest,
  ): Promise<PageResponse<ContactMessage>> {
    return this.contactMessageRepository.listForAdmin(filter, pageRequest);
  }
}
