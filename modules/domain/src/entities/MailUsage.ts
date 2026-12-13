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
  /**
   * Budget reserved for client reservation mail and other non-critical mail.
   * Resource notification mail stops at
   * dailyLimit - reservedCritical - reservedClientNotification.
   * Required field — approved on ticket #611 (arch:approved).
   */
  reservedClientNotification: number;
  /** Remaining budget for critical mail, >= 0 */
  remaining: number;
  /** ISO instant or null */
  quotaExhaustedUntil: string | null;
}
