import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SendContactReplyCommand } from '@fe/domain';
import {
  sendContactReplyForAdminUseCase,
  listContactRepliesForAdminUseCase,
} from '../app/container';
import { contactMessageKeys } from './useContactMessages';

export const contactReplyKeys = {
  list: (messageId: string) => ['contact-messages', 'replies', messageId] as const,
};

export function useContactReplies(messageId: string | undefined) {
  return useQuery({
    queryKey: contactReplyKeys.list(messageId ?? ''),
    queryFn: () => listContactRepliesForAdminUseCase.execute(messageId!),
    enabled: !!messageId,
  });
}

export function useSendContactReply() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (args: { id: string; command: SendContactReplyCommand }) =>
      sendContactReplyForAdminUseCase.execute(args.id, args.command),
    // Both SENT and FAILED store a reply; SENT also flips the message to ANSWERED, so refresh the
    // history, the detail, the lists and the NEW badge count (all under the `all` prefix).
    onSuccess: () => queryClient.invalidateQueries({ queryKey: contactMessageKeys.all }),
  });
}
