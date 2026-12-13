import { describe, it, expect, vi, beforeEach } from 'vitest';
import { GetMailUsageUseCaseImpl } from '../mail-usage/GetMailUsageUseCaseImpl';
import type { MailUsage, MailUsageRepository } from '@fe/domain';

const usage: MailUsage = {
  asOf: '2026-11-30T10:00:00Z',
  sentByCategory: {
    ACTIVATION: 10,
    PASSWORD_RESET: 2,
    ADMIN_PASSWORD_RESET: 0,
    BUSINESS_MEMBERSHIP: 1,
    RESERVATION_APPROVAL_NOTIFICATION: 40,
    CONTACT_REPLY: 3,
  },
  totalSent: 56,
  dailyLimit: 500,
  reservedCritical: 50,
  reservedClientNotification: 100,
  remaining: 394,
  quotaExhaustedUntil: null,
};

let mockRepo: MailUsageRepository;

beforeEach(() => {
  mockRepo = {
    getMailUsage: vi.fn().mockResolvedValue(usage),
  };
});

describe('GetMailUsageUseCaseImpl', () => {
  it('delegates to the repository and returns the usage unmodified', async () => {
    const useCase = new GetMailUsageUseCaseImpl(mockRepo);

    const result = await useCase.execute();

    expect(mockRepo.getMailUsage).toHaveBeenCalledTimes(1);
    expect(result).toBe(usage);
  });

  it('propagates a repository failure', async () => {
    const failure = new Error('forbidden');
    mockRepo.getMailUsage = vi.fn().mockRejectedValue(failure);
    const useCase = new GetMailUsageUseCaseImpl(mockRepo);

    await expect(useCase.execute()).rejects.toBe(failure);
  });
});
