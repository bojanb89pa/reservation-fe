import { describe, it, expect, vi, beforeEach } from 'vitest';
import { SubmitContactMessageUseCaseImpl } from '../contact-message/SubmitContactMessageUseCaseImpl';
import { ContactMessageRateLimitError } from '@fe/domain';
import type { ContactMessageRepository, SubmitContactMessageCommand } from '@fe/domain';

const command: SubmitContactMessageCommand = {
  name: 'Jane Doe',
  email: 'jane@example.com',
  category: 'GENERAL',
  message: 'Hello, I have a question about my reservation.',
} as SubmitContactMessageCommand;

let mockRepo: ContactMessageRepository;

beforeEach(() => {
  mockRepo = {
    submit: vi.fn().mockResolvedValue(undefined),
    listForAdmin: vi.fn(),
    countForAdmin: vi.fn(),
    getByIdForAdmin: vi.fn(),
    updateForAdmin: vi.fn(),
    sendReplyForAdmin: vi.fn(),
    listRepliesForAdmin: vi.fn(),
  };
});

describe('SubmitContactMessageUseCaseImpl', () => {
  it('delegates the command to the repository and resolves with nothing', async () => {
    const useCase = new SubmitContactMessageUseCaseImpl(mockRepo);

    const result = await useCase.execute(command);

    expect(mockRepo.submit).toHaveBeenCalledWith(command);
    expect(result).toBeUndefined();
  });

  it('propagates a rate-limit rejection from the repository', async () => {
    const failure = new ContactMessageRateLimitError();
    mockRepo.submit = vi.fn().mockRejectedValue(failure);
    const useCase = new SubmitContactMessageUseCaseImpl(mockRepo);

    await expect(useCase.execute(command)).rejects.toBe(failure);
  });
});
