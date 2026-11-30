import type { AxiosInstance } from 'axios';
import type {
  ContactMessage,
  ContactMessageCount,
  ContactMessageFilter,
  ContactMessageRepository,
  ContactMessageStatus,
  ContactReply,
  PageRequest,
  PageResponse,
  SendContactReplyCommand,
  SubmitContactMessageCommand,
  UpdateContactMessageCommand,
} from '@fe/domain';
import { ApiError } from '../api/apiError';
import { tokenStorage } from '../api/tokenStorage';

interface ContactMessagePageBody {
  content: ContactMessage[];
  size: number;
  page: number;
  totalElements: number;
  totalPages: number;
}

export class ContactMessageApiRepository implements ContactMessageRepository {
  /**
   * @param adminClient authenticated auth-service client (bearer, refresh) for the admin routes.
   * @param publicClient plain auth-service client for `POST /auth/contact`: it never refreshes
   *   the session or redirects to login, so a signed-out guest can always submit.
   */
  constructor(
    private readonly adminClient: AxiosInstance,
    private readonly publicClient: AxiosInstance,
  ) {}

  async submit(command: SubmitContactMessageCommand): Promise<void> {
    const body = {
      name: command.name,
      email: command.email,
      category: command.category,
      message: command.message,
      honeypot: command.honeypot,
      ...(command.language != null ? { language: command.language } : {}),
    };
    const token = tokenStorage.getAccessToken();
    if (!token) {
      await this.publicClient.post('/contact', body);
      return;
    }
    try {
      // Signed in: send the token so the BE records `userId`.
      await this.publicClient.post('/contact', body, {
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch (error) {
      if (!(error instanceof ApiError) || !error.isUnauthorized) throw error;
      await this.publicClient.post('/contact', body);
    }
  }

  async listForAdmin(
    filter: ContactMessageFilter,
    pageRequest: PageRequest,
  ): Promise<PageResponse<ContactMessage>> {
    const response = await this.adminClient.get<ContactMessagePageBody>('/admin/contact-messages', {
      params: {
        ...(filter.status ? { status: filter.status } : {}),
        page: pageRequest.page,
        size: pageRequest.size,
      },
    });
    const data = response.data;
    return {
      content: data.content,
      page: data.page,
      size: data.size,
      totalElements: data.totalElements,
      totalPages: data.totalPages,
      nextCursor: null,
      prevCursor: null,
      hasNext: null,
      hasPrevious: null,
    };
  }

  async countForAdmin(status: ContactMessageStatus): Promise<ContactMessageCount> {
    const response = await this.adminClient.get<ContactMessageCount>(
      '/admin/contact-messages/count',
      { params: { status } },
    );
    return response.data;
  }

  async getByIdForAdmin(id: string): Promise<ContactMessage> {
    const response = await this.adminClient.get<ContactMessage>(`/admin/contact-messages/${id}`);
    return response.data;
  }

  async updateForAdmin(id: string, command: UpdateContactMessageCommand): Promise<ContactMessage> {
    const body: UpdateContactMessageCommand = {};
    if (command.status !== undefined) body.status = command.status;
    if (command.adminNote !== undefined) body.adminNote = command.adminNote;
    const response = await this.adminClient.patch<ContactMessage>(
      `/admin/contact-messages/${id}`,
      body,
    );
    return response.data;
  }

  async sendReplyForAdmin(id: string, command: SendContactReplyCommand): Promise<ContactReply> {
    const response = await this.adminClient.post<ContactReply>(
      `/admin/contact-messages/${id}/replies`,
      { body: command.body },
    );
    return response.data;
  }

  async listRepliesForAdmin(id: string): Promise<ContactReply[]> {
    const response = await this.adminClient.get<ContactReply[]>(
      `/admin/contact-messages/${id}/replies`,
    );
    return response.data;
  }
}
