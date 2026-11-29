import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AxiosError, type AxiosInstance } from 'axios';
import { ContactMessageRateLimitError, NotFoundError, ValidationError } from '@fe/domain';
import { ApiError, normalizeAxiosError } from '../../api/apiError';
import { tokenStorage } from '../../api/tokenStorage';
import { ContactMessageApiRepository } from '../ContactMessageApiRepository';

const message = { id: 'm1', name: 'Ana', status: 'NEW' };

function setup() {
  const admin = {
    get: vi.fn().mockResolvedValue({ data: message }),
    patch: vi.fn().mockResolvedValue({ data: message }),
  };
  const pub = { post: vi.fn().mockResolvedValue({ data: undefined }) };
  const repo = new ContactMessageApiRepository(
    admin as unknown as AxiosInstance,
    pub as unknown as AxiosInstance,
  );
  return { admin, pub, repo };
}

function axiosError(method: string, url: string, status: number, data: object) {
  const config = { url, method } as never;
  return new AxiosError(
    'x',
    'ERR',
    config,
    {},
    {
      status,
      data,
      headers: {},
      statusText: '',
      config,
    },
  );
}

const command = {
  name: 'Ana',
  email: 'a@b.c',
  category: 'GENERAL' as const,
  message: 'Hello world!',
};

describe('ContactMessageApiRepository', () => {
  beforeEach(() => localStorage.clear());

  it('submit posts the body without Authorization when signed out', async () => {
    const { pub, repo } = setup();
    await repo.submit({ ...command, honeypot: '' });
    expect(pub.post).toHaveBeenCalledWith('/contact', { ...command, honeypot: '' });
  });

  it('submit sends the token when signed in', async () => {
    tokenStorage.setAccessToken('tok');
    const { pub, repo } = setup();
    await repo.submit(command);
    expect(pub.post).toHaveBeenCalledWith('/contact', expect.any(Object), {
      headers: { Authorization: 'Bearer tok' },
    });
  });

  it('submit retries as guest when the token is rejected with 401', async () => {
    tokenStorage.setAccessToken('stale');
    const { pub, repo } = setup();
    pub.post.mockRejectedValueOnce(new ApiError('no', 401));
    await repo.submit(command);
    expect(pub.post).toHaveBeenCalledTimes(2);
    expect(pub.post.mock.calls[1]).toHaveLength(2);
  });

  it('submit rethrows other errors', async () => {
    tokenStorage.setAccessToken('tok');
    const { pub, repo } = setup();
    const err = new ContactMessageRateLimitError('slow');
    pub.post.mockRejectedValue(err);
    await expect(repo.submit(command)).rejects.toBe(err);
  });

  it('listForAdmin maps the page and omits status when not set', async () => {
    const { admin, repo } = setup();
    admin.get.mockResolvedValue({
      data: { content: [message], size: 20, page: 1, totalElements: 21, totalPages: 2 },
    });
    const result = await repo.listForAdmin({}, { page: 1, size: 20 });
    expect(admin.get).toHaveBeenCalledWith('/admin/contact-messages', {
      params: { page: 1, size: 20 },
    });
    expect(result).toEqual({
      content: [message],
      size: 20,
      page: 1,
      totalElements: 21,
      totalPages: 2,
      nextCursor: null,
      prevCursor: null,
      hasNext: null,
      hasPrevious: null,
    });
  });

  it('listForAdmin sends status when set', async () => {
    const { admin, repo } = setup();
    admin.get.mockResolvedValue({
      data: { content: [], size: 10, page: 0, totalElements: 0, totalPages: 0 },
    });
    await repo.listForAdmin({ status: 'NEW' }, { page: 0, size: 10 });
    expect(admin.get).toHaveBeenCalledWith('/admin/contact-messages', {
      params: { status: 'NEW', page: 0, size: 10 },
    });
  });

  it('countForAdmin', async () => {
    const { admin, repo } = setup();
    admin.get.mockResolvedValue({ data: { status: 'NEW', count: 3 } });
    await expect(repo.countForAdmin('NEW')).resolves.toEqual({ status: 'NEW', count: 3 });
    expect(admin.get).toHaveBeenCalledWith('/admin/contact-messages/count', {
      params: { status: 'NEW' },
    });
  });

  it('getByIdForAdmin', async () => {
    const { admin, repo } = setup();
    await expect(repo.getByIdForAdmin('m1')).resolves.toBe(message);
    expect(admin.get).toHaveBeenCalledWith('/admin/contact-messages/m1');
  });

  it('updateForAdmin sends only the given fields', async () => {
    const { admin, repo } = setup();
    await repo.updateForAdmin('m1', { status: 'ANSWERED' });
    expect(admin.patch).toHaveBeenCalledWith('/admin/contact-messages/m1', { status: 'ANSWERED' });
    await repo.updateForAdmin('m1', { adminNote: '' });
    expect(admin.patch).toHaveBeenLastCalledWith('/admin/contact-messages/m1', { adminNote: '' });
  });
});

describe('contact message error mapping', () => {
  it('maps 429 on POST /contact', () => {
    const e = normalizeAxiosError(
      axiosError('post', '/contact', 429, {
        message: 'Too many',
        code: 'error.contact_message.rate_limit_exceeded',
      }),
    );
    expect(e).toBeInstanceOf(ContactMessageRateLimitError);
    expect(e.message).toBe('Too many');
  });

  it('maps 404 on GET and PATCH by id', () => {
    for (const method of ['get', 'patch']) {
      const e = normalizeAxiosError(
        axiosError(method, '/admin/contact-messages/m1', 404, {
          code: 'error.contact_message.not_found',
        }),
      );
      expect(e).toBeInstanceOf(NotFoundError);
    }
  });

  it('maps 400 to ValidationError with the BE message', () => {
    const e = normalizeAxiosError(
      axiosError('post', '/contact', 400, { message: 'email: invalid' }),
    );
    expect(e).toBeInstanceOf(ValidationError);
    expect(e.message).toBe('email: invalid');
  });

  it('keeps 401 as ApiError and does not map 404 of count', () => {
    expect(
      normalizeAxiosError(axiosError('get', '/admin/contact-messages', 401, {})),
    ).toBeInstanceOf(ApiError);
    expect(
      normalizeAxiosError(axiosError('get', '/admin/contact-messages/count', 404, {})),
    ).toBeInstanceOf(ApiError);
  });

  it('does not treat 403 as success', () => {
    const e = normalizeAxiosError(axiosError('get', '/admin/contact-messages/m1', 403, {}));
    expect(e).not.toBeInstanceOf(ApiError);
    expect(e.name).toBe('UnauthorizedError');
  });
});
