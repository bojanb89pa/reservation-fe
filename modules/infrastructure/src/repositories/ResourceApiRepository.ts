import type { AxiosInstance } from 'axios';
import type {
  ResourceRepository,
  Resource,
  ManagementResource,
  CreateResourceCommand,
  UpdateResourceCommand,
  PageRequest,
  PageResponse,
} from '@fe/domain';

type ManagementResourceDto = Omit<ManagementResource, 'notificationEmail'> & {
  notificationEmail?: string | null;
};

function toManagementResource(dto: ManagementResourceDto): ManagementResource {
  return { ...dto, notificationEmail: dto.notificationEmail ?? null };
}

export class ResourceApiRepository implements ResourceRepository {
  constructor(private readonly client: AxiosInstance) {}

  async getAllByBusiness(
    businessId: string,
    pageRequest: PageRequest,
  ): Promise<PageResponse<Resource>> {
    const response = await this.client.get<PageResponse<Resource>>(
      `/businesses/${businessId}/resources`,
      { params: { page: pageRequest.page, size: pageRequest.size } },
    );
    return response.data;
  }

  async getById(id: string): Promise<Resource> {
    const response = await this.client.get<Resource>(`/resources/${id}`);
    return response.data;
  }

  async create(businessId: string, command: CreateResourceCommand): Promise<ManagementResource> {
    const response = await this.client.post<ManagementResourceDto>(
      `/businesses/${businessId}/resources`,
      {
        id: null,
        businessId,
        ...command,
      },
    );
    return toManagementResource(response.data);
  }

  async update(id: string, command: UpdateResourceCommand): Promise<ManagementResource> {
    // PUT is a full replacement: an absent or empty email is sent as null so the address is cleared.
    const response = await this.client.put<ManagementResourceDto>(`/resources/${id}`, {
      name: command.name,
      notificationEmail: command.notificationEmail || null,
    });
    return toManagementResource(response.data);
  }
}
