import type {
  ContactMessageRepository,
  SubmitContactMessageCommand,
  SubmitContactMessageUseCase,
} from '@fe/domain';

export class SubmitContactMessageUseCaseImpl implements SubmitContactMessageUseCase {
  constructor(private readonly contactMessageRepository: ContactMessageRepository) {}

  execute(command: SubmitContactMessageCommand): Promise<void> {
    return this.contactMessageRepository.submit(command);
  }
}
