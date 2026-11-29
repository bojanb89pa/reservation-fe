import type { ContactMessageCount, ContactMessageStatus } from '../../entities/ContactMessage';

export interface CountContactMessagesForAdminUseCase {
  execute(status: ContactMessageStatus): Promise<ContactMessageCount>;
}
