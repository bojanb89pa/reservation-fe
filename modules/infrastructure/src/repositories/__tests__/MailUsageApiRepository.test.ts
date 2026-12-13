import { describe, expect, it, vi } from 'vitest';
import { AxiosError, type AxiosInstance } from 'axios';
import type { MailUsage } from '@fe/domain';
import { ApiError, normalizeAxiosError } from '../../api/apiError';
import { MailUsageApiRepository } from '../MailUsageApiRepository';

const usage: MailUsage = {
  asOf: '2026-11-30T10:00:00Z',
  sentByCategory: {
    ACTIVATION: 3,
    PASSWORD_RESET: 1,
    ADMIN_PASSWORD_RESET: 0,
    BUSINESS_MEMBERSHIP: 2,
    RESERVATION_APPROVAL_NOTIFICATION: 5,
    CONTACT_REPLY: 4,
  },
  totalSent: 15,
  dailyLimit: 500,
  reservedCritical: 50,
  reservedClientNotification: 100,
  remaining: 435,
  quotaExhaustedUntil: null,
};

function axiosError(status: number) {
  const config = { url: '/admin/mail-usage', method: 'get' } as never;
  return new AxiosError('x', 'ERR', config, {}, {
    status,
    data: {},
    headers: {},
    statusText: '',
    config,
  });
}

describe('MailUsageApiRepository', () => {
  it('GETs /admin/mail-usage and returns the body as MailUsage', async () => {
    const admin = { get: vi.fn().mockResolvedValue({ data: usage }) };
    const repo = new MailUsageApiRepository(admin as unknown as AxiosInstance);

    await expect(repo.getMailUsage()).resolves.toEqual(usage);
    expect(admin.get).toHaveBeenCalledWith('/admin/mail-usage');
  });

  it('propagates client errors unchanged', async () => {
    const error = new ApiError('Forbidden', 403);
    const admin = { get: vi.fn().mockRejectedValue(error) };
    const repo = new MailUsageApiRepository(admin as unknown as AxiosInstance);

    await expect(repo.getMailUsage()).rejects.toBe(error);
  });

  it('normalizes 401 and 403 responses', () => {
    expect(normalizeAxiosError(axiosError(401))).toBeInstanceOf(ApiError);
    expect(normalizeAxiosError(axiosError(403))).toBeInstanceOf(ApiError);
  });
});
