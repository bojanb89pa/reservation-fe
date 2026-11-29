import type { ContactMessage } from '../../entities/ContactMessage';
import type { ContactMessageFilter } from '../../types/ContactMessageFilter';
import type { PageRequest, PageResponse } from '../../types/Page';

export interface ListContactMessagesForAdminUseCase {
  execute(
    filter: ContactMessageFilter,
    pageRequest: PageRequest,
  ): Promise<PageResponse<ContactMessage>>;
}
