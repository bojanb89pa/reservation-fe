import type { ResourceType } from './ResourceType';

/** Public resource shape. Never carries `notificationEmail` (BE strips it from public routes). */
export interface Resource {
  id: string | null;
  businessId: string;
  type: ResourceType;
  name: string;
}

/**
 * Resource as returned by the management routes (`POST /businesses/{id}/resources`,
 * `PUT /resources/{id}`). Only these responses carry `notificationEmail`.
 */
export interface ManagementResource extends Resource {
  notificationEmail: string | null;
}

export interface CreateResourceCommand {
  type: ResourceType;
  name: string;
  /** Optional; BE trims and lowercases the domain. */
  notificationEmail?: string | null;
}

/** Full replacement of `name` + `notificationEmail`; absent, `null` or empty clears the address. */
export interface UpdateResourceCommand {
  name: string;
  notificationEmail?: string | null;
}

/** Max length of `notificationEmail` accepted by the BE. */
export const MAX_RESOURCE_NOTIFICATION_EMAIL_LENGTH = 320;
