import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ListContactRepliesForAdminUseCaseImpl } from '../contact-message/ListContactRepliesForAdminUseCaseImpl';
import type { ContactMessageRepository, ContactReply } from '@fe/domain';

const messageId = 'c0ffee00-0000-0000-0000-000000000002';
const replies: ContactReply[] = [
  {
    id: 'reply-1',
    body: 'First reply',
    sentAt: '2026-11-30T10:00:00',
    deliveryStatus: 'FAILED',
    error: 'SMTP timeout',
  },
  {
    id: 'reply-2',
    body: 'Second reply',
    sentAt: '2026-11-30T10:05:00',
    deliveryStatus: 'SENT',
    error: null,
  },
];

let mockRepo: ContactMessageRepository;

beforeEach(() => {
  mockRepo = {
    submit: vi.fn(),
    listForAdmin: vi.fn(),
    countForAdmin: vi.fn(),
    getByIdForAdmin: vi.fn(),
    updateForAdmin: vi.fn(),
    sendReplyForAdmin: vi.fn(),
    listRepliesForAdmin: vi.fn().mockResolvedValue(replies),
  };
});

describe('ListContactRepliesForAdminUseCaseImpl', () => {
  it('delegates the message id to the repository and returns the replies unmodified', async () => {
    const useCase = new ListContactRepliesForAdminUseCaseImpl(mockRepo);

    const result = await useCase.execute(messageId);

    expect(mockRepo.listRepliesForAdmin).toHaveBeenCalledWith(messageId);
    expect(result).toBe(replies);
  });

  it('propagates a repository failure', async () => {
    const failure = new Error('not found');
    mockRepo.listRepliesForAdmin = vi.fn().mockRejectedValue(failure);
    const useCase = new ListContactRepliesForAdminUseCaseImpl(mockRepo);

    await expect(useCase.execute(messageId)).rejects.toBe(failure);
  });
});
