import { describe, it, expect, vi, beforeEach } from 'vitest';
import { CreateResourceUseCaseImpl } from '../resource/CreateResourceUseCaseImpl';
import type { ResourceRepository, ManagementResource, CreateResourceCommand } from '@fe/domain';

const businessId = 'c0ffee00-0000-0000-0000-000000000001';

const resource: ManagementResource = {
  id: 'c0ffee00-0000-0000-0000-000000000002',
  businessId,
  type: 'TABLE',
  name: 'Table 4',
  notificationEmail: 'owner@example.com',
};

const command: CreateResourceCommand = {
  type: 'TABLE',
  name: 'Table 4',
  notificationEmail: 'owner@example.com',
};

let mockRepo: ResourceRepository;

beforeEach(() => {
  mockRepo = {
    getAllByBusiness: vi.fn(),
    getById: vi.fn(),
    create: vi.fn().mockResolvedValue(resource),
    update: vi.fn(),
  };
});

describe('CreateResourceUseCaseImpl', () => {
  it('delegates to the repository and returns the created resource with notificationEmail', async () => {
    const useCase = new CreateResourceUseCaseImpl(mockRepo);

    const result = await useCase.execute(businessId, command);

    expect(mockRepo.create).toHaveBeenCalledWith(businessId, command);
    expect(result).toEqual(resource);
  });

  it('propagates a repository failure', async () => {
    const failure = new Error('invalid notification email');
    mockRepo.create = vi.fn().mockRejectedValue(failure);
    const useCase = new CreateResourceUseCaseImpl(mockRepo);

    await expect(useCase.execute(businessId, command)).rejects.toBe(failure);
  });
});
