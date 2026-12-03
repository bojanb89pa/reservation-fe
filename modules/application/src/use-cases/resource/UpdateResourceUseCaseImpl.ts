import type {
  ResourceRepository,
  UpdateResourceUseCase,
  ManagementResource,
  UpdateResourceCommand,
} from '@fe/domain';

export class UpdateResourceUseCaseImpl implements UpdateResourceUseCase {
  constructor(private readonly resourceRepository: ResourceRepository) {}

  execute(id: string, command: UpdateResourceCommand): Promise<ManagementResource> {
    return this.resourceRepository.update(id, command);
  }
}
