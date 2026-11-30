import { describe, it, expect, vi, beforeEach } from 'vitest';
import { UpdateContactMessageForAdminUseCaseImpl } from '../contact-message/UpdateContactMessageForAdminUseCaseImpl';
import type {
  ContactMessageRepository,
  ContactMessage,
  UpdateContactMessageCommand,
} from '@fe/domain';

const id = 'c0ffee00-0000-0000-0000-000000000002';
const command = { status: 'ANSWERED' } as UpdateContactMessageCommand;
const updated = { id, status: 'ANSWERED' } as unknown as ContactMessage;

let mockRepo: ContactMessageRepository;

beforeEach(() => {
  mockRepo = {
    submit: vi.fn(),
    listForAdmin: vi.fn(),
    countForAdmin: vi.fn(),
    getByIdForAdmin: vi.fn(),
    updateForAdmin: vi.fn().mockResolvedValue(updated),
    sendReplyForAdmin: vi.fn(),
    listRepliesForAdmin: vi.fn(),
  };
});

describe('UpdateContactMessageForAdminUseCaseImpl', () => {
  it('delegates id and command to the repository and returns the updated message unmodified', async () => {
    const useCase = new UpdateContactMessageForAdminUseCaseImpl(mockRepo);

    const result = await useCase.execute(id, command);

    expect(mockRepo.updateForAdmin).toHaveBeenCalledWith(id, command);
    expect(result).toBe(updated);
  });

  it('propagates a repository failure', async () => {
    const failure = new Error('not found');
    mockRepo.updateForAdmin = vi.fn().mockRejectedValue(failure);
    const useCase = new UpdateContactMessageForAdminUseCaseImpl(mockRepo);

    await expect(useCase.execute(id, command)).rejects.toBe(failure);
  });
});
