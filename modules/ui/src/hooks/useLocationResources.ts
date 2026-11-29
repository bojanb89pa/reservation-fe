import { useQuery, useQueries, useMutation, useQueryClient } from '@tanstack/react-query';
import type { AddResourceToLocationCommand, BusinessLocation } from '@fe/domain';
import {
  listLocationResourcesUseCase,
  addResourceToLocationUseCase,
  removeResourceFromLocationUseCase,
} from '../app/container';

const locationResourceKeys = {
  byLocation: (businessId: string, locationId: string) =>
    ['businesses', businessId, 'locations', locationId, 'resources'] as const,
};

export function useLocationResources(businessId: string, locationId: string) {
  return useQuery({
    queryKey: locationResourceKeys.byLocation(businessId, locationId),
    queryFn: () => listLocationResourcesUseCase.execute(businessId, locationId),
    enabled: !!businessId && !!locationId,
  });
}

/**
 * Time zone for the booking calendar of the selected resource: the zone of the location
 * the resource is assigned to. Falls back to the first business location that has a zone
 * (undefined if none; the calendar then uses Europe/Belgrade).
 */
export function useResourceTimezone(
  businessId: string,
  locations: BusinessLocation[] | undefined,
  resourceId: string | undefined,
): string | undefined {
  const list = locations ?? [];
  const results = useQueries({
    queries: list.map((l) => ({
      queryKey: locationResourceKeys.byLocation(businessId, l.id),
      queryFn: () => listLocationResourcesUseCase.execute(businessId, l.id),
      enabled: !!businessId && !!resourceId,
    })),
  });
  const fallback = list.find((l) => l.timezone)?.timezone ?? undefined;
  if (!resourceId) return fallback;
  const zones = new Set<string>();
  list.forEach((l, i) => {
    const assigned = results[i]?.data?.some((a) => a.resourceId === resourceId);
    if (assigned && l.timezone) zones.add(l.timezone);
  });
  // Known limitation: a resource assigned to locations in different zones (or to none)
  // gets the fallback zone (first business location with a zone).
  return zones.size === 1 ? [...zones][0] : fallback;
}

export function useAddLocationResource(businessId: string, locationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (command: AddResourceToLocationCommand) =>
      addResourceToLocationUseCase.execute(businessId, locationId, command),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: locationResourceKeys.byLocation(businessId, locationId),
      }),
  });
}

export function useRemoveLocationResource(businessId: string, locationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (resourceId: string) =>
      removeResourceFromLocationUseCase.execute(businessId, locationId, resourceId),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: locationResourceKeys.byLocation(businessId, locationId),
      }),
  });
}
