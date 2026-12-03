import type { ManagementResource, UpdateResourceCommand } from '../../entities/Resource';

export interface UpdateResourceUseCase {
  execute(id: string, command: UpdateResourceCommand): Promise<ManagementResource>;
}
