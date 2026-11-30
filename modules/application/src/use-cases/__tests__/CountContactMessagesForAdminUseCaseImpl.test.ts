import { describe, it, expect, vi, beforeEach } from 'vitest';
import { CountContactMessagesForAdminUseCaseImpl } from '../contact-message/CountContactMessagesForAdminUseCaseImpl';
import type {
  ContactMessageRepository,
  ContactMessageCount,
  ContactMessageStatus,
} from '@fe/domain';

const count = { status: 'NEW', count: 3 } as unknown as ContactMessageCount;

let mockRepo: ContactMessageRepository;

beforeEach(() => {
  mockRepo = {
    submit: vi.fn(),
    listForAdmin: vi.fn(),
    countForAdmin: vi.fn().mockResolvedValue(count),
    getByIdForAdmin: vi.fn(),
    updateForAdmin: vi.fn(),
    sendReplyForAdmin: vi.fn(),
    listRepliesForAdmin: vi.fn(),
  };
});

describe('CountContactMessagesForAdminUseCaseImpl', () => {
  it('delegates the status to the repository and returns the count unmodified', async () => {
    const useCase = new CountContactMessagesForAdminUseCaseImpl(mockRepo);
    const status: ContactMessageStatus = 'NEW';

    const result = await useCase.execute(status);

    expect(mockRepo.countForAdmin).toHaveBeenCalledWith('NEW');
    expect(result).toBe(count);
  });

  it('propagates a repository failure', async () => {
    const failure = new Error('forbidden');
    mockRepo.countForAdmin = vi.fn().mockRejectedValue(failure);
    const useCase = new CountContactMessagesForAdminUseCaseImpl(mockRepo);

    await expect(useCase.execute('NEW')).rejects.toBe(failure);
  });
});
