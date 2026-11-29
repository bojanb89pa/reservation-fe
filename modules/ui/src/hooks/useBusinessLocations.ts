import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { BusinessLocation, CreateBusinessLocationCommand } from '@fe/domain';
import { listBusinessLocationsUseCase, createBusinessLocationUseCase } from '../app/container';

const locationKeys = {
  byBusiness: (businessId: string) => ['businesses', businessId, 'locations'] as const,
};

export function useBusinessLocations(businessId: string) {
  return useQuery({
    queryKey: locationKeys.byBusiness(businessId),
    queryFn: () => listBusinessLocationsUseCase.execute(businessId),
    enabled: !!businessId,
  });
}

/**
 * Time zone for the public booking calendar: the zone of the first business location that has
 * one (undefined if none; the calendar then uses Europe/Belgrade). Public pages must not call
 * the non-public location-resources endpoint; BE docs/time-zones.md assumes all locations of a
 * business share one zone.
 */
export function businessTimezone(locations: BusinessLocation[] | undefined): string | undefined {
  return locations?.find((l) => l.timezone)?.timezone ?? undefined;
}

export function useCreateBusinessLocation(businessId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (command: CreateBusinessLocationCommand) =>
      createBusinessLocationUseCase.execute(businessId, command),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: locationKeys.byBusiness(businessId) }),
  });
}
