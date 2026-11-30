import { describe, it, expect, vi, beforeEach } from 'vitest';
import { GetContactMessageForAdminUseCaseImpl } from '../contact-message/GetContactMessageForAdminUseCaseImpl';
import type { ContactMessageRepository, ContactMessage } from '@fe/domain';

const id = 'c0ffee00-0000-0000-0000-000000000002';
const message = { id } as unknown as ContactMessage;

let mockRepo: ContactMessageRepository;

beforeEach(() => {
  mockRepo = {
    submit: vi.fn(),
    listForAdmin: vi.fn(),
    countForAdmin: vi.fn(),
    getByIdForAdmin: vi.fn().mockResolvedValue(message),
    updateForAdmin: vi.fn(),
    sendReplyForAdmin: vi.fn(),
    listRepliesForAdmin: vi.fn(),
  };
});

describe('GetContactMessageForAdminUseCaseImpl', () => {
  it('delegates the id to the repository and returns the message unmodified', async () => {
    const useCase = new GetContactMessageForAdminUseCaseImpl(mockRepo);

    const result = await useCase.execute(id);

    expect(mockRepo.getByIdForAdmin).toHaveBeenCalledWith(id);
    expect(result).toBe(message);
  });

  it('propagates a repository failure', async () => {
    const failure = new Error('not found');
    mockRepo.getByIdForAdmin = vi.fn().mockRejectedValue(failure);
    const useCase = new GetContactMessageForAdminUseCaseImpl(mockRepo);

    await expect(useCase.execute(id)).rejects.toBe(failure);
  });
});
