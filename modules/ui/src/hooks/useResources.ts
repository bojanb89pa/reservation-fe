import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { QueryClient } from '@tanstack/react-query';
import {
  getAllResourcesUseCase,
  createResourceUseCase,
  updateResourceUseCase,
} from '../app/container';
import type { CreateResourceCommand, ManagementResource, UpdateResourceCommand } from '@fe/domain';

export const resourceKeys = {
  all: ['resources'] as const,
  byBusiness: (businessId: string) => ['resources', 'business', businessId] as const,
  // Deliberately outside the `byBusiness` prefix so list invalidation never touches it.
  notificationEmails: (businessId: string) => ['resource-notification-emails', businessId] as const,
};

/** Resource id → last known notification email, as seen in create/update responses. */
export type KnownResourceEmails = Record<string, string | null>;

export function useResources(businessId: string, page = 0, size = 100) {
  return useQuery({
    queryKey: resourceKeys.byBusiness(businessId),
    queryFn: () => getAllResourcesUseCase.execute(businessId, { page, size }),
    enabled: !!businessId,
  });
}

/**
 * Public resource reads never return `notificationEmail`, so the UI remembers the addresses
 * it has seen in create/update responses. Entries are re-inserted on every update, so the
 * most recently touched resource is last in insertion order.
 */
function rememberEmail(queryClient: QueryClient, businessId: string, resource: ManagementResource) {
  queryClient.setQueryData<KnownResourceEmails>(
    resourceKeys.notificationEmails(businessId),
    (prev) => {
      if (!resource.id) return prev ?? {};
      const next: KnownResourceEmails = { ...prev };
      delete next[resource.id];
      next[resource.id] = resource.notificationEmail;
      return next;
    },
  );
}

/** Emails known from earlier create/update responses, keyed by resource id (cache only). */
export function useKnownResourceEmails(businessId: string): KnownResourceEmails {
  const { data } = useQuery<KnownResourceEmails>({
    queryKey: resourceKeys.notificationEmails(businessId),
    queryFn: () => ({}),
    initialData: {},
    staleTime: Infinity,
    gcTime: Infinity,
    enabled: false,
  });
  return data;
}

export function useCreateResource(businessId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (command: CreateResourceCommand) =>
      createResourceUseCase.execute(businessId, command),
    onSuccess: (resource) => {
      rememberEmail(queryClient, businessId, resource);
      return queryClient.invalidateQueries({ queryKey: resourceKeys.byBusiness(businessId) });
    },
  });
}

export function useUpdateResource(businessId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, command }: { id: string; command: UpdateResourceCommand }) =>
      updateResourceUseCase.execute(id, command),
    onSuccess: (resource) => {
      rememberEmail(queryClient, businessId, resource);
      return queryClient.invalidateQueries({ queryKey: resourceKeys.byBusiness(businessId) });
    },
  });
}
