import type { MailUsage } from '../../entities/MailUsage';

export interface GetMailUsageUseCase {
  execute(): Promise<MailUsage>;
}
