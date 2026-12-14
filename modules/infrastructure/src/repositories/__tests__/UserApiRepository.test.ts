import { describe, expect, it, vi } from 'vitest';
import type { AxiosInstance } from 'axios';
import { UserApiRepository } from '../UserApiRepository';

function setup() {
  const client = { patch: vi.fn().mockResolvedValue({ data: { id: 'u1', firstName: 'Ana' } }) };
  const repo = new UserApiRepository(client as unknown as AxiosInstance);
  return { client, repo };
}

describe('UserApiRepository.updateOwnProfile', () => {
  it('sends PATCH /users/me with only firstName and lastName', async () => {
    const { client, repo } = setup();
    const command = { firstName: 'Ana', lastName: 'Anić', email: 'x@y.z' };
    await repo.updateOwnProfile(command);
    expect(client.patch).toHaveBeenCalledWith('/users/me', {
      firstName: 'Ana',
      lastName: 'Anić',
    });
  });

  it('includes language when defined', async () => {
    const { client, repo } = setup();
    await repo.updateOwnProfile({ firstName: 'Ana', lastName: 'Anić', language: 'sr' });
    expect(client.patch).toHaveBeenCalledWith('/users/me', {
      firstName: 'Ana',
      lastName: 'Anić',
      language: 'sr',
    });
  });

  it.each([undefined, null])('omits language when %s', async (language) => {
    const { client, repo } = setup();
    await repo.updateOwnProfile({ firstName: 'Ana', lastName: 'Anić', language });
    const body = client.patch.mock.calls[0][1] as Record<string, unknown>;
    expect(body).not.toHaveProperty('language');
  });

  it('passes language from the response through', async () => {
    const { client, repo } = setup();
    client.patch.mockResolvedValue({ data: { id: 'u1', language: 'en' } });
    await expect(repo.updateOwnProfile({ firstName: 'A', lastName: 'B' })).resolves.toEqual({
      id: 'u1',
      language: 'en',
    });
  });

  it('returns the response body', async () => {
    const { repo } = setup();
    await expect(repo.updateOwnProfile({ firstName: 'Ana', lastName: 'Anić' })).resolves.toEqual({
      id: 'u1',
      firstName: 'Ana',
    });
  });

  it('propagates errors already normalized by the client interceptor', async () => {
    const { client, repo } = setup();
    const err = new Error('unprocessable');
    client.patch.mockRejectedValue(err);
    await expect(repo.updateOwnProfile({ firstName: '', lastName: '' })).rejects.toBe(err);
  });
});

describe('UserApiRepository language passthrough', () => {
  it('createByAdmin sends language in the POST body', async () => {
    const client = { post: vi.fn().mockResolvedValue({ data: { id: 'u2', language: 'sr' } }) };
    const repo = new UserApiRepository(client as unknown as AxiosInstance);
    const command = {
      email: 'a@b.c',
      firstName: 'A',
      lastName: 'B',
      password: 'secret123',
      language: 'sr',
    } as unknown as Parameters<UserApiRepository['createByAdmin']>[0];
    await expect(repo.createByAdmin(command)).resolves.toEqual({ id: 'u2', language: 'sr' });
    expect(client.post).toHaveBeenCalledWith('/users/admin/accounts', command);
  });
});
