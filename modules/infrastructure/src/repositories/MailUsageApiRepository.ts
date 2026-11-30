import type { AxiosInstance } from 'axios';
import type { MailUsage, MailUsageRepository } from '@fe/domain';

export class MailUsageApiRepository implements MailUsageRepository {
  /**
   * @param adminClient authenticated auth-service client (bearer, refresh); its interceptors
   *   route axios errors (401, 403) through `normalizeAxiosError`.
   */
  constructor(private readonly adminClient: AxiosInstance) {}

  async getMailUsage(): Promise<MailUsage> {
    const response = await this.adminClient.get<MailUsage>('/admin/mail-usage');
    return response.data;
  }
}
