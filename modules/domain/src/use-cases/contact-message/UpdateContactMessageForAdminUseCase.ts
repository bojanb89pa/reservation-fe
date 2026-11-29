import type { ContactMessage, UpdateContactMessageCommand } from '../../entities/ContactMessage';

export interface UpdateContactMessageForAdminUseCase {
  execute(id: string, command: UpdateContactMessageCommand): Promise<ContactMessage>;
}
