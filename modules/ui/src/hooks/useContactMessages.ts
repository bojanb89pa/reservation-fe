import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type {
  ContactMessageFilter,
  ContactMessageStatus,
  PageRequest,
  SubmitContactMessageCommand,
  UpdateContactMessageCommand,
} from '@fe/domain';
import {
  submitContactMessageUseCase,
  listContactMessagesForAdminUseCase,
  countContactMessagesForAdminUseCase,
  getContactMessageForAdminUseCase,
  updateContactMessageForAdminUseCase,
} from '../app/container';

export const contactMessageKeys = {
  all: ['contact-messages'] as const,
  list: (filter: ContactMessageFilter, pageRequest: PageRequest) =>
    ['contact-messages', 'list', filter, pageRequest] as const,
  detail: (id: string) => ['contact-messages', 'detail', id] as const,
  count: (status: ContactMessageStatus) => ['contact-messages', 'count', status] as const,
};

export function useSubmitContactMessage() {
  return useMutation({
    mutationFn: (command: SubmitContactMessageCommand) =>
      submitContactMessageUseCase.execute(command),
  });
}

export function useContactMessagesList(filter: ContactMessageFilter, pageRequest: PageRequest) {
  return useQuery({
    queryKey: contactMessageKeys.list(filter, pageRequest),
    queryFn: () => listContactMessagesForAdminUseCase.execute(filter, pageRequest),
  });
}

export function useContactMessageCount(status: ContactMessageStatus, enabled = true) {
  return useQuery({
    queryKey: contactMessageKeys.count(status),
    queryFn: () => countContactMessagesForAdminUseCase.execute(status),
    enabled,
  });
}

export function useContactMessage(id: string | undefined) {
  return useQuery({
    queryKey: contactMessageKeys.detail(id ?? ''),
    queryFn: () => getContactMessageForAdminUseCase.execute(id!),
    enabled: !!id,
  });
}

export function useUpdateContactMessage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (args: { id: string; command: UpdateContactMessageCommand }) =>
      updateContactMessageForAdminUseCase.execute(args.id, args.command),
    // `all` prefix covers the lists, the detail and the NEW badge count.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: contactMessageKeys.all }),
  });
}
