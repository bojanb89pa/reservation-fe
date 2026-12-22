import { describe, expect, it, vi } from 'vitest';
import type { AxiosInstance } from 'axios';
import { AuthApiRepository } from '../AuthApiRepository';

describe('AuthApiRepository.register', () => {
  it('sends language in the POST /users/register body', async () => {
    const client = { post: vi.fn().mockResolvedValue({ data: { id: 'u1', language: 'sr' } }) };
    const repo = new AuthApiRepository(client as unknown as AxiosInstance);
    const registration = {
      email: 'a@b.c',
      password: 'secret123',
      firstName: 'A',
      lastName: 'B',
      language: 'sr',
    } as unknown as Parameters<AuthApiRepository['register']>[0];
    await expect(repo.register(registration)).resolves.toEqual({ id: 'u1', language: 'sr' });
    expect(client.post).toHaveBeenCalledWith('/users/register', registration);
  });
});
