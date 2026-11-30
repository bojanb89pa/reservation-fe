import { describe, it, expect, vi, beforeEach } from 'vitest';
import { SendContactReplyForAdminUseCaseImpl } from '../contact-message/SendContactReplyForAdminUseCaseImpl';
import type {
  ContactMessageRepository,
  ContactReply,
  SendContactReplyCommand,
} from '@fe/domain';

const messageId = 'c0ffee00-0000-0000-0000-000000000002';
const command: SendContactReplyCommand = { body: 'Thanks for reaching out.' };
const sentReply: ContactReply = {
  id: 'reply-1',
  body: 'Thanks for reaching out.',
  sentAt: '2026-11-30T10:00:00',
  deliveryStatus: 'SENT',
  error: null,
};
const failedReply: ContactReply = {
  id: 'reply-2',
  body: 'Thanks for reaching out.',
  sentAt: '2026-11-30T10:05:00',
  deliveryStatus: 'FAILED',
  error: 'SMTP timeout',
};

let mockRepo: ContactMessageRepository;

beforeEach(() => {
  mockRepo = {
    submit: vi.fn(),
    listForAdmin: vi.fn(),
    countForAdmin: vi.fn(),
    getByIdForAdmin: vi.fn(),
    updateForAdmin: vi.fn(),
    sendReplyForAdmin: vi.fn().mockResolvedValue(sentReply),
    listRepliesForAdmin: vi.fn(),
  };
});

describe('SendContactReplyForAdminUseCaseImpl', () => {
  it('delegates id and command to the repository and returns the SENT reply unmodified', async () => {
    const useCase = new SendContactReplyForAdminUseCaseImpl(mockRepo);

    const result = await useCase.execute(messageId, command);

    expect(mockRepo.sendReplyForAdmin).toHaveBeenCalledWith(messageId, command);
    expect(result).toBe(sentReply);
  });

  it('returns a FAILED reply as-is instead of throwing', async () => {
    mockRepo.sendReplyForAdmin = vi.fn().mockResolvedValue(failedReply);
    const useCase = new SendContactReplyForAdminUseCaseImpl(mockRepo);

    const result = await useCase.execute(messageId, command);

    expect(result).toBe(failedReply);
    expect(result.deliveryStatus).toBe('FAILED');
  });

  it('propagates a repository failure', async () => {
    const failure = new Error('forbidden');
    mockRepo.sendReplyForAdmin = vi.fn().mockRejectedValue(failure);
    const useCase = new SendContactReplyForAdminUseCaseImpl(mockRepo);

    await expect(useCase.execute(messageId, command)).rejects.toBe(failure);
  });
});
