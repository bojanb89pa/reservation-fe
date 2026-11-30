import type {
  GetMailUsageUseCase,
  MailUsage,
  MailUsageRepository,
} from '@fe/domain';

export class GetMailUsageUseCaseImpl implements GetMailUsageUseCase {
  constructor(private readonly mailUsageRepository: MailUsageRepository) {}

  execute(): Promise<MailUsage> {
    return this.mailUsageRepository.getMailUsage();
  }
}
