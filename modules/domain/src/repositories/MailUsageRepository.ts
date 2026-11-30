import type { MailUsage } from '../entities/MailUsage';

export interface MailUsageRepository {
  /** GET /auth/admin/mail-usage (ROLE_ADMIN). */
  getMailUsage(): Promise<MailUsage>;
}
