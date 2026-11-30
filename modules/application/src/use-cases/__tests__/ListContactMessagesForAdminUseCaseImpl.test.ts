import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ListContactMessagesForAdminUseCaseImpl } from '../contact-message/ListContactMessagesForAdminUseCaseImpl';
import type {
  ContactMessageRepository,
  ContactMessageFilter,
  PageRequest,
  PageResponse,
  ContactMessage,
} from '@fe/domain';

const filter = { status: 'NEW' } as ContactMessageFilter;
const pageRequest = { page: 0, size: 20 } as PageRequest;
const page = {
  content: [{ id: 'msg-1' }] as ContactMessage[],
  page: 0,
  size: 20,
  totalElements: 1,
  totalPages: 1,
} as unknown as PageResponse<ContactMessage>;

let mockRepo: ContactMessageRepository;

beforeEach(() => {
  mockRepo = {
    submit: vi.fn(),
    listForAdmin: vi.fn().mockResolvedValue(page),
    countForAdmin: vi.fn(),
    getByIdForAdmin: vi.fn(),
    updateForAdmin: vi.fn(),
    sendReplyForAdmin: vi.fn(),
    listRepliesForAdmin: vi.fn(),
  };
});

describe('ListContactMessagesForAdminUseCaseImpl', () => {
  it('delegates filter and page request to the repository and returns the page unmodified', async () => {
    const useCase = new ListContactMessagesForAdminUseCaseImpl(mockRepo);

    const result = await useCase.execute(filter, pageRequest);

    expect(mockRepo.listForAdmin).toHaveBeenCalledWith(filter, pageRequest);
    expect(result).toBe(page);
  });

  it('propagates a repository failure', async () => {
    const failure = new Error('forbidden');
    mockRepo.listForAdmin = vi.fn().mockRejectedValue(failure);
    const useCase = new ListContactMessagesForAdminUseCaseImpl(mockRepo);

    await expect(useCase.execute(filter, pageRequest)).rejects.toBe(failure);
  });
});
