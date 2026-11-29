import type { ContactMessage } from '../../entities/ContactMessage';

export interface GetContactMessageForAdminUseCase {
  execute(id: string): Promise<ContactMessage>;
}
