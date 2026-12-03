import { describe, it, expect, vi, beforeEach } from 'vitest';
import { UpdateResourceUseCaseImpl } from '../resource/UpdateResourceUseCaseImpl';
import type { ResourceRepository, ManagementResource, UpdateResourceCommand } from '@fe/domain';

const resourceId = 'c0ffee00-0000-0000-0000-000000000002';

const resource: ManagementResource = {
  id: resourceId,
  businessId: 'c0ffee00-0000-0000-0000-000000000001',
  type: 'ROOM',
  name: 'Room 1',
  notificationEmail: 'owner@example.com',
};

const command: UpdateResourceCommand = {
  name: 'Room 1',
  notificationEmail: 'owner@example.com',
};

let mockRepo: ResourceRepository;

beforeEach(() => {
  mockRepo = {
    getAllByBusiness: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn().mockResolvedValue(resource),
  };
});

describe('UpdateResourceUseCaseImpl', () => {
  it('delegates to the repository with id and command and returns the updated resource', async () => {
    const useCase = new UpdateResourceUseCaseImpl(mockRepo);

    const result = await useCase.execute(resourceId, command);

    expect(mockRepo.update).toHaveBeenCalledWith(resourceId, command);
    expect(result).toEqual(resource);
  });

  it('passes a null notificationEmail through to clear the address', async () => {
    const clearCommand: UpdateResourceCommand = { name: 'Room 1', notificationEmail: null };
    mockRepo.update = vi.fn().mockResolvedValue({ ...resource, notificationEmail: null });
    const useCase = new UpdateResourceUseCaseImpl(mockRepo);

    const result = await useCase.execute(resourceId, clearCommand);

    expect(mockRepo.update).toHaveBeenCalledWith(resourceId, clearCommand);
    expect(result.notificationEmail).toBeNull();
  });

  it('propagates a repository failure', async () => {
    const failure = new Error('invalid notification email');
    mockRepo.update = vi.fn().mockRejectedValue(failure);
    const useCase = new UpdateResourceUseCaseImpl(mockRepo);

    await expect(useCase.execute(resourceId, command)).rejects.toBe(failure);
  });
});
