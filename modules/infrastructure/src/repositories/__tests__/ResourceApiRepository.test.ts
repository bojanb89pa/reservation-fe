import { describe, expect, it, vi } from 'vitest';
import type { AxiosError, AxiosInstance } from 'axios';
import { ResourceErrorCode, UnprocessableEntityError } from '@fe/domain';
import { ApiError, normalizeAxiosError, type ApiErrorBody } from '../../api/apiError';
import { ResourceApiRepository } from '../ResourceApiRepository';

const base = { id: 'r1', businessId: 'b1', type: 'ROOM', name: 'Sala' };

function make(method: string, url: string, status: number, data: ApiErrorBody) {
  return {
    message: 'Request failed',
    config: { method, url },
    response: { status, data },
  } as unknown as AxiosError<ApiErrorBody>;
}

describe('ResourceApiRepository', () => {
  it('create posts notificationEmail and maps undefined to null', async () => {
    const client = { post: vi.fn().mockResolvedValue({ data: base }) };
    const repo = new ResourceApiRepository(client as unknown as AxiosInstance);

    const result = await repo.create('b1', {
      type: 'ROOM',
      name: 'Sala',
      notificationEmail: 'a@b.rs',
    } as never);

    expect(client.post).toHaveBeenCalledWith(
      '/businesses/b1/resources',
      expect.objectContaining({ businessId: 'b1', notificationEmail: 'a@b.rs' }),
    );
    expect(result.notificationEmail).toBeNull();
  });

  it('create returns the email from the response', async () => {
    const client = {
      post: vi.fn().mockResolvedValue({ data: { ...base, notificationEmail: 'a@b.rs' } }),
    };
    const repo = new ResourceApiRepository(client as unknown as AxiosInstance);

    const result = await repo.create('b1', { type: 'ROOM', name: 'Sala' } as never);

    expect(result.notificationEmail).toBe('a@b.rs');
  });

  it('update PUTs name and notificationEmail', async () => {
    const client = {
      put: vi.fn().mockResolvedValue({ data: { ...base, notificationEmail: 'a@b.rs' } }),
    };
    const repo = new ResourceApiRepository(client as unknown as AxiosInstance);

    const result = await repo.update('r1', { name: 'Sala', notificationEmail: 'a@b.rs' });

    expect(client.put).toHaveBeenCalledWith('/resources/r1', {
      name: 'Sala',
      notificationEmail: 'a@b.rs',
    });
    expect(result.notificationEmail).toBe('a@b.rs');
  });

  it.each([undefined, null, ''])('update sends null for email %j', async (email) => {
    const client = { put: vi.fn().mockResolvedValue({ data: base }) };
    const repo = new ResourceApiRepository(client as unknown as AxiosInstance);

    const result = await repo.update('r1', { name: 'Sala', notificationEmail: email });

    expect(client.put).toHaveBeenCalledWith('/resources/r1', {
      name: 'Sala',
      notificationEmail: null,
    });
    expect(result.notificationEmail).toBeNull();
  });

  it('getById does not add notificationEmail', async () => {
    const client = { get: vi.fn().mockResolvedValue({ data: base }) };
    const repo = new ResourceApiRepository(client as unknown as AxiosInstance);

    await expect(repo.getById('r1')).resolves.toEqual(base);
  });
});

describe('normalizeAxiosError NOTIFICATION_EMAIL_INVALID', () => {
  const body = {
    message: 'error.resource.notification_email_invalid',
    code: 'error.resource.notification_email_invalid',
  };

  it.each([
    ['post', '/businesses/b1/resources'],
    ['put', '/resources/r1'],
  ])('keeps the BE code on 400 %s %s', (method, url) => {
    const result = normalizeAxiosError(make(method, url, 400, body));
    expect(result).toBeInstanceOf(UnprocessableEntityError);
    expect((result as UnprocessableEntityError).code).toBe(
      ResourceErrorCode.NOTIFICATION_EMAIL_INVALID,
    );
  });

  it('leaves 400 without a code as ApiError', () => {
    const result = normalizeAxiosError(make('put', '/resources/r1', 400, { message: 'name' }));
    expect(result).toBeInstanceOf(ApiError);
  });
});
