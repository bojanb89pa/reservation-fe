import { BusinessErrorCode, BusinessOwnerRequiredError } from '@fe/domain';

/** True for the 403 `error.business.owner_required` a non-owner gets on a business mutation. */
export function isOwnerRequiredError(err: unknown): boolean {
  if (err instanceof BusinessOwnerRequiredError) return true;
  return (
    err instanceof Error &&
    ((err as { code?: string }).code === BusinessErrorCode.OWNER_REQUIRED ||
      err.message === BusinessErrorCode.OWNER_REQUIRED)
  );
}
