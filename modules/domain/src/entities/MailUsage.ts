export type MailCategory =
  | 'ACTIVATION'
  | 'PASSWORD_RESET'
  | 'ADMIN_PASSWORD_RESET'
  | 'BUSINESS_MEMBERSHIP'
  | 'RESERVATION_APPROVAL_NOTIFICATION'
  | 'CONTACT_REPLY';

export interface MailUsage {
  /** ISO instant */
  asOf: string;
  /** Last 24 h, all categories present */
  sentByCategory: Record<MailCategory, number>;
  totalSent: number;
  dailyLimit: number;
  /** Non-critical mail stops at dailyLimit - reservedCritical */
  reservedCritical: number;
  /** Remaining budget for critical mail, >= 0 */
  remaining: number;
  /** ISO instant or null */
  quotaExhaustedUntil: string | null;
}
