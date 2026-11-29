import type { SubmitContactMessageCommand } from '../../entities/ContactMessage';

export interface SubmitContactMessageUseCase {
  execute(command: SubmitContactMessageCommand): Promise<void>;
}
