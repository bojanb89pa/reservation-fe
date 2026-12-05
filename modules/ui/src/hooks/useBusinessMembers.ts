import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { BusinessMemberRole, NotifyBusinessMembershipCommand } from '@fe/domain';
import {
  listBusinessMembersUseCase,
  addBusinessMemberUseCase,
  removeBusinessMemberUseCase,
  notifyBusinessMembershipUseCase,
} from '../app/container';
import { useCurrentUserId, useIsAdmin } from './useCurrentRoles';

export const memberKeys = {
  byRole: (businessId: string, role: BusinessMemberRole) =>
    ['businesses', businessId, 'members', role] as const,
};

export function useBusinessMembers(businessId: string, role: BusinessMemberRole) {
  return useQuery({
    queryKey: memberKeys.byRole(businessId, role),
    queryFn: () => listBusinessMembersUseCase.execute(businessId, role),
    enabled: !!businessId,
  });
}

export function useAddBusinessMember(businessId: string, role: BusinessMemberRole) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (email: string) => addBusinessMemberUseCase.execute({ businessId, email, role }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: memberKeys.byRole(businessId, role) }),
  });
}

export function useNotifyBusinessMembership() {
  return useMutation({
    mutationFn: (command: NotifyBusinessMembershipCommand) =>
      notifyBusinessMembershipUseCase.execute(command),
  });
}

export function useRemoveBusinessMember(businessId: string, role: BusinessMemberRole) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) =>
      removeBusinessMemberUseCase.execute({ businessId, userId, role }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: memberKeys.byRole(businessId, role) }),
  });
}

export function useIsBusinessMember(businessId: string | undefined): boolean {
  const currentUserId = useCurrentUserId();
  const enabled = !!businessId && !!currentUserId;

  const { data: owners } = useQuery({
    queryKey: memberKeys.byRole(businessId ?? '', 'OWNER'),
    queryFn: () => listBusinessMembersUseCase.execute(businessId!, 'OWNER'),
    enabled,
  });
  const { data: employees } = useQuery({
    queryKey: memberKeys.byRole(businessId ?? '', 'EMPLOYEE'),
    queryFn: () => listBusinessMembersUseCase.execute(businessId!, 'EMPLOYEE'),
    enabled,
  });

  if (!currentUserId || !businessId) return false;
  return (
    (owners ?? []).some((m) => m.userId === currentUserId) ||
    (employees ?? []).some((m) => m.userId === currentUserId)
  );
}

/**
 * Whether the signed-in user is an OWNER of the business, from the business's owner list.
 * The business response carries no owner id, so owner-only sections must not rely on `Business.ownerId`.
 */
export function useIsBusinessOwner(businessId: string | undefined): boolean {
  const currentUserId = useCurrentUserId();
  const { data: owners } = useQuery({
    queryKey: memberKeys.byRole(businessId ?? '', 'OWNER'),
    queryFn: () => listBusinessMembersUseCase.execute(businessId!, 'OWNER'),
    enabled: !!businessId && !!currentUserId,
  });

  if (!currentUserId || !businessId) return false;
  return (owners ?? []).some((m) => m.userId === currentUserId);
}

/** Business mutations are allowed only for an OWNER of that business or an ADMIN (never EMPLOYEE). */
export function useCanManageBusiness(businessId: string | undefined): boolean {
  const isAdmin = useIsAdmin();
  const isOwner = useIsBusinessOwner(businessId);
  return isAdmin || isOwner;
}
