import type {
  ResourceRepository,
  CreateResourceUseCase,
  ManagementResource,
  CreateResourceCommand,
} from '@fe/domain';

export class CreateResourceUseCaseImpl implements CreateResourceUseCase {
  constructor(private readonly resourceRepository: ResourceRepository) {}

  execute(businessId: string, command: CreateResourceCommand): Promise<ManagementResource> {
    return this.resourceRepository.create(businessId, command);
  }
}
