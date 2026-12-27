import type { AxiosError, InternalAxiosRequestConfig } from 'axios';
import {
  DomainError,
  PasswordErrorCode,
  UserErrorCode,
  FileUploadError,
  FileUploadErrorCode,
  NotFoundError,
  ConflictError,
  BusinessOwnerRequiredError,
  UnprocessableEntityError,
  ValidationError,
  UnauthorizedError,
  ReservationSlotTakenError,
  ReservationErrorCode,
  BusinessErrorCode,
  ResourceErrorCode,
  ReservationCancellationErrorCode,
  TokenExchangeError,
  ContactMessageErrorCode,
  ContactMessageRateLimitError,
  ReservationCalendarErrorCode,
  ReservationCalendarNotAvailableError,
} from '@fe/domain';

export interface ApiErrorBody {
  message?: string;
  error?: string;
  status?: number;
  code?: string;
  /** OAuth2 error body of `POST /oauth2/token`. */
  error_description?: string;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly body?: ApiErrorBody,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }

  get isForbidden(): boolean {
    return this.status === 403;
  }

  get isNotFound(): boolean {
    return this.status === 404;
  }
}

/** `POST /api/files` or `POST /auth/users/files` — the multipart upload endpoints. */
const FILE_UPLOAD_PATH = /\/files\/?$/;
/** `PUT|DELETE /api/businesses/{id}/image` — claiming or clearing a business image. */
const BUSINESS_IMAGE_PATH = /\/businesses\/[^/]+\/image\/?$/;
// WARNING: assumed DELETE also warrants file-error mapping, mirroring BUSINESS_IMAGE_PATH below — verify before merging
/** `PUT|DELETE /auth/users/me/profile-picture` — claiming or clearing a profile picture. */
const PROFILE_PICTURE_PATH = /\/users\/me\/profile-picture\/?$/;
/** `GET|POST|PUT|PATCH|DELETE /auth/users/admin/accounts(/{id}...)` — admin user management routes. */
const ADMIN_USER_ACCOUNTS_PATH = /\/users\/admin\/accounts(\/.*)?$/;
/** `POST /businesses/{id}/owners|employees` — adding a business member (BE answers 403 to a non-owner, non-admin caller). */
const BUSINESS_MEMBER_ADD_PATH = /\/businesses\/[^/]+\/(owners|employees)\/?$/;
/** `POST /resources/{resourceId}/reservations/{id}/cancel` — user-initiated reservation cancel. */
const RESERVATION_CANCEL_PATH = /\/reservations\/[^/]+\/cancel\/?$/;

/** `POST /resources/{resourceId}/reservations` — creating a reservation. */
const RESERVATION_CREATE_PATH = /\/resources\/[^/]+\/reservations\/?$/;
/** `POST /resources/{resourceId}/reservations/{id}/approve` — approving a PENDING reservation. */
const RESERVATION_APPROVE_PATH = /\/reservations\/[^/]+\/approve\/?$/;
/** `POST /client-applications/reservations` — reservation created through a client application. */
const CLIENT_APPLICATION_RESERVATION_PATH = /\/client-applications\/reservations\/?$/;
/** `POST /client-applications/reservations/{id}/cancel` — partner cancels a reservation. */
const CLIENT_APPLICATION_RESERVATION_CANCEL_PATH =
  /\/client-applications\/reservations\/[^/]+\/cancel\/?$/;
/** `PUT|DELETE /businesses/{id}/cancellation-deadline` — owner-only cancellation deadline. */
const CANCELLATION_DEADLINE_PATH = /\/businesses\/[^/]+\/cancellation-deadline\/?$/;
/** `GET /admin/client-applications/{id}` — partner detail (resource-service). */
const CLIENT_APPLICATION_DETAIL_PATH = /\/admin\/client-applications\/([^/]+)\/?$/;
/** `GET|PUT /admin/client-applications/{id}/integration` — partner integration (auth-service). */
const CLIENT_APPLICATION_INTEGRATION_PATH =
  /\/admin\/client-applications\/([^/]+)\/integration\/?$/;
/** `POST /client-application-consents/{id}/approve|revoke` — owner consent decisions. */
const CLIENT_APPLICATION_CONSENT_PATH =
  /\/client-application-consents\/([^/]+)\/(?:approve|revoke)\/?$/;
/** `DELETE /auth/users/me/mcp-consents?clientId=` — revoking an MCP (CIMD) client consent. */
const MCP_CONSENT_PATH = /\/users\/me\/mcp-consents\/?$/;
/** `GET /client-applications/{id}/widget-config` — public widget config (resource-service). */
const WIDGET_CONFIG_PATH = /\/client-applications\/([^/]+)\/widget-config\/?$/;
/** `POST /oauth2/token` — token endpoint (auth-service). */
const OAUTH_TOKEN_PATH = /\/oauth2\/token\/?$/;
/** `POST /auth/contact` — public contact form submission. */
const CONTACT_SUBMIT_PATH = /\/contact\/?$/;
/** `GET|PATCH /auth/admin/contact-messages/{id}` — a single contact message (`count` is a sibling route, not an id). */
const ADMIN_CONTACT_MESSAGE_PATH = /\/admin\/contact-messages\/(?!count\/?$)([^/]+)\/?$/;
/** `GET|POST /auth/admin/contact-messages/{id}/replies` — replies of a single contact message. */
const ADMIN_CONTACT_REPLIES_PATH = /\/admin\/contact-messages\/([^/]+)\/replies\/?$/;
/** `POST /businesses/{id}/resources` — creating a resource. */
const RESOURCE_CREATE_PATH = /\/businesses\/[^/]+\/resources\/?$/;
/** `PUT /resources/{id}` — updating a resource. */
const RESOURCE_UPDATE_PATH = /\/resources\/[^/]+\/?$/;
/** `GET /reservations/{id}/calendar.ics`, also under `/client-applications` — the `.ics` download. */
const RESERVATION_CALENDAR_PATH = /\/reservations\/([^/]+)\/calendar\.ics\/?$/;
const TOKEN_EXCHANGE_GRANT ='urn:ietf:params:oauth:grant-type:token-exchange';

// WARNING: 401 on admin-user routes stays a generic ApiError (not UnauthorizedError) because authInterceptors.ts's refresh-retry only fires for `instanceof ApiError` — verify before merging
type AdminUserDomainError = NotFoundError | ConflictError | ValidationError | UnauthorizedError;

const ADMIN_USER_REASON_BY_STATUS: Readonly<
  Partial<Record<number, (message: string) => AdminUserDomainError>>
> = {
  400: (message) => new ValidationError(message),
  403: () => new UnauthorizedError(),
  404: () => new NotFoundError('User'),
  409: (message) => new ConflictError(message),
};

type ContactMessageDomainError =
  | ContactMessageRateLimitError
  | NotFoundError
  | ValidationError
  | UnauthorizedError;

type ReservationCancelDomainError = NotFoundError | ConflictError | UnprocessableEntityError;

const RESERVATION_CANCEL_REASON_BY_STATUS: Readonly<
  Partial<Record<number, (message: string) => ReservationCancelDomainError>>
> = {
  404: () => new NotFoundError('Reservation'),
  409: (message) => new ConflictError(message),
  422: (message) => new UnprocessableEntityError(message),
};

type ClientApplicationDomainError = NotFoundError | ValidationError | UnprocessableEntityError;

const CLIENT_APPLICATION_INTEGRATION_REASON_BY_STATUS: Readonly<
  Partial<Record<number, (message: string, id: string) => ClientApplicationDomainError>>
> = {
  400: (message) => new ValidationError(message),
  404: (_message, id) => new NotFoundError('ClientApplication', id),
  422: (message) => new UnprocessableEntityError(message),
};

/**
 * Status-to-reason table for file routes only. The backend body carries a raw
 * key such as `error.file.too_large`, so the status is what we branch on.
 */
const FILE_UPLOAD_REASON_BY_STATUS: Readonly<Partial<Record<number, FileUploadErrorCode>>> = {
  400: FileUploadErrorCode.CONTENT_TYPE_UNSUPPORTED,
  403: FileUploadErrorCode.UPLOAD_FORBIDDEN,
  404: FileUploadErrorCode.UPLOAD_NOT_FOUND,
  413: FileUploadErrorCode.FILE_TOO_LARGE,
};

function isPasswordErrorCode(code: string | undefined): code is PasswordErrorCode {
  return Object.values<string>(PasswordErrorCode).includes(code ?? '');
}

function isFileRelatedRequest(config: InternalAxiosRequestConfig | undefined): boolean {
  const path = (config?.url ?? '').split('?')[0];
  const method = (config?.method ?? '').toUpperCase();
  if (method === 'POST') return FILE_UPLOAD_PATH.test(path);
  if (method === 'PUT' || method === 'DELETE') {
    return BUSINESS_IMAGE_PATH.test(path) || PROFILE_PICTURE_PATH.test(path);
  }
  return false;
}

function isAdminUserAccountsRequest(config: InternalAxiosRequestConfig | undefined): boolean {
  const path = (config?.url ?? '').split('?')[0];
  return ADMIN_USER_ACCOUNTS_PATH.test(path);
}

function isBusinessMemberAddRequest(config: InternalAxiosRequestConfig | undefined): boolean {
  const path = (config?.url ?? '').split('?')[0];
  const method = (config?.method ?? '').toUpperCase();
  return method === 'POST' && BUSINESS_MEMBER_ADD_PATH.test(path);
}

function isReservationCancelRequest(config: InternalAxiosRequestConfig | undefined): boolean {
  const path = (config?.url ?? '').split('?')[0];
  const method = (config?.method ?? '').toUpperCase();
  return method === 'POST' && RESERVATION_CANCEL_PATH.test(path);
}

function isSlotTakenReservationRequest(config: InternalAxiosRequestConfig | undefined): boolean {
  const path = (config?.url ?? '').split('?')[0];
  const method = (config?.method ?? '').toUpperCase();
  if (method !== 'POST') return false;
  return (
    RESERVATION_CREATE_PATH.test(path) ||
    RESERVATION_APPROVE_PATH.test(path) ||
    CLIENT_APPLICATION_RESERVATION_PATH.test(path)
  );
}

function isReservationCreateRequest(config: InternalAxiosRequestConfig | undefined): boolean {
  const path = (config?.url ?? '').split('?')[0];
  const method = (config?.method ?? '').toUpperCase();
  return method === 'POST' && RESERVATION_CREATE_PATH.test(path);
}

function isResourceWriteRequest(config: InternalAxiosRequestConfig | undefined): boolean {
  const path = (config?.url ?? '').split('?')[0];
  const method = (config?.method ?? '').toUpperCase();
  return (
    (method === 'POST' && RESOURCE_CREATE_PATH.test(path)) ||
    (method === 'PUT' && RESOURCE_UPDATE_PATH.test(path))
  );
}

function isCancellationDeadlineRequest(config: InternalAxiosRequestConfig | undefined): boolean {
  const path = (config?.url ?? '').split('?')[0];
  const method = (config?.method ?? '').toUpperCase();
  return (method === 'PUT' || method === 'DELETE') && CANCELLATION_DEADLINE_PATH.test(path);
}

/** Carry the BE code through the constructor so the UI can branch on it. */
function toUnprocessableWithCode(
  message: string,
  body: ApiErrorBody | undefined,
): UnprocessableEntityError {
  return new UnprocessableEntityError(message, body?.code ?? undefined);
}

function toCancellationDeadlineError(
  status: number,
  message: string,
  body: ApiErrorBody | undefined,
): UnprocessableEntityError | null {
  if (status === 422 && body?.code === BusinessErrorCode.CANCELLATION_MIN_NOTICE_INVALID) {
    return toUnprocessableWithCode(message, body);
  }
  return null;
}

function toClientApplicationError(
  config: InternalAxiosRequestConfig | undefined,
  status: number,
  message: string,
): ClientApplicationDomainError | null {
  const path = (config?.url ?? '').split('?')[0];
  const integrationId = CLIENT_APPLICATION_INTEGRATION_PATH.exec(path)?.[1];
  if (integrationId) {
    return (
      CLIENT_APPLICATION_INTEGRATION_REASON_BY_STATUS[status]?.(message, integrationId) ?? null
    );
  }
  const detailId = CLIENT_APPLICATION_DETAIL_PATH.exec(path)?.[1];
  if (detailId && status === 404) return new NotFoundError('ClientApplication', detailId);
  const consentId = CLIENT_APPLICATION_CONSENT_PATH.exec(path)?.[1];
  if (consentId && status === 404) return new NotFoundError('ClientApplicationConsent', consentId);
  return null;
}

function isMcpConsentRevokeRequest(config: InternalAxiosRequestConfig | undefined): boolean {
  const path = (config?.url ?? '').split('?')[0];
  const method = (config?.method ?? '').toUpperCase();
  return method === 'DELETE' && MCP_CONSENT_PATH.test(path);
}

function isTokenExchangeRequest(config: InternalAxiosRequestConfig | undefined): boolean {
  const path = (config?.url ?? '').split('?')[0];
  const method = (config?.method ?? '').toUpperCase();
  if (method !== 'POST' || !OAUTH_TOKEN_PATH.test(path)) return false;
  // Only the token-exchange grant is mapped; code/refresh grants on the same endpoint stay ApiError.
  const data = config?.data as unknown;
  if (data === undefined || data === null) return false;
  const params = new URLSearchParams(typeof data === 'string' ? data : String(data));
  return params.get('grant_type') === TOKEN_EXCHANGE_GRANT;
}

function toTokenExchangeError(body: ApiErrorBody | undefined): TokenExchangeError | null {
  if (typeof body?.error !== 'string' || body.error === '') return null;
  return new TokenExchangeError(body.error, body.error_description);
}

function toWidgetError(
  config: InternalAxiosRequestConfig | undefined,
  status: number,
  message: string,
  body: ApiErrorBody | undefined,
): NotFoundError | UnprocessableEntityError | null {
  const path = (config?.url ?? '').split('?')[0];
  const method = (config?.method ?? '').toUpperCase();
  const widgetId = WIDGET_CONFIG_PATH.exec(path)?.[1];
  if (widgetId && method === 'GET' && status === 404) {
    return new NotFoundError('ClientApplication', widgetId);
  }
  if (method === 'POST' && CLIENT_APPLICATION_RESERVATION_CANCEL_PATH.test(path)) {
    if (status === 404) return new NotFoundError('Reservation');
    if (status === 422) return new UnprocessableEntityError(message, body?.code ?? undefined);
  }
  if (method === 'POST' && CLIENT_APPLICATION_RESERVATION_PATH.test(path)) {
    if (status === 404) return new NotFoundError('Resource');
    if (status === 422) return new UnprocessableEntityError(message, body?.code ?? undefined);
  }
  return null;
}

/** A missing `code` (unreadable body) falls back to the status alone. */
function toReservationCalendarError(
  config: InternalAxiosRequestConfig | undefined,
  status: number,
  body: ApiErrorBody | undefined,
): NotFoundError | ReservationCalendarNotAvailableError | null {
  const path = (config?.url ?? '').split('?')[0];
  const method = (config?.method ?? '').toUpperCase();
  const reservationId = RESERVATION_CALENDAR_PATH.exec(path)?.[1];
  if (!reservationId || method !== 'GET') return null;
  if (
    status === 404 &&
    (!body?.code || body.code === ReservationCalendarErrorCode.RESERVATION_NOT_FOUND)
  ) {
    return new NotFoundError('Reservation', reservationId);
  }
  if (
    status === 409 &&
    (!body?.code || body.code === ReservationCalendarErrorCode.CALENDAR_NOT_AVAILABLE)
  ) {
    return new ReservationCalendarNotAvailableError(body?.message);
  }
  return null;
}

function readBlobAsText(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  });
}

/**
 * With `responseType: 'blob'` the JSON error body arrives as a `Blob`. Replaces it in place with
 * the parsed object so `normalizeAxiosError` can read it; an unreadable or non-JSON body is left
 * as it is, and the mapping then relies on the status. Response interceptors await this first.
 */
export async function readBlobErrorBody(error: AxiosError<ApiErrorBody>): Promise<void> {
  const response = error.response;
  const data: unknown = response?.data;
  if (!response || !(data instanceof Blob)) return;
  try {
    response.data = JSON.parse(await readBlobAsText(data)) as ApiErrorBody;
  } catch {
    // Not JSON: keep the original body.
  }
}

function toContactMessageError(
  config: InternalAxiosRequestConfig | undefined,
  status: number,
  message: string,
  body: ApiErrorBody | undefined,
): ContactMessageDomainError | null {
  const path = (config?.url ?? '').split('?')[0];
  const method = (config?.method ?? '').toUpperCase();
  if (method === 'POST' && CONTACT_SUBMIT_PATH.test(path)) {
    if (status === 429) return new ContactMessageRateLimitError(message);
    if (status === 400) return new ValidationError(message);
    return null;
  }
  const isReplies =
    ADMIN_CONTACT_REPLIES_PATH.test(path) && (method === 'GET' || method === 'POST');
  if (
    isReplies ||
    (ADMIN_CONTACT_MESSAGE_PATH.test(path) && (method === 'GET' || method === 'PATCH'))
  ) {
    const pathPattern = isReplies ? ADMIN_CONTACT_REPLIES_PATH : ADMIN_CONTACT_MESSAGE_PATH;
    const id = pathPattern.exec(path)?.[1];
    if (status === 404 && (!body?.code || body.code === ContactMessageErrorCode.NOT_FOUND)) {
      return new NotFoundError('ContactMessage', id);
    }
    if (status === 400) return new ValidationError(message);
    if (status === 403) return new UnauthorizedError();
  }
  return null;
}

// WARNING: non-file, non-admin-user, non-reservation routes keep returning ApiError with a status, as before — verify before merging
export function normalizeAxiosError(
  error: AxiosError<ApiErrorBody>,
):
  | ApiError
  | FileUploadError
  | AdminUserDomainError
  | ReservationCancelDomainError
  | ReservationSlotTakenError
  | BusinessOwnerRequiredError
  | ClientApplicationDomainError
  | ContactMessageDomainError
  | TokenExchangeError
  | ReservationCalendarNotAvailableError
  | DomainError {
  const status = error.response?.status ?? 0;
  const body = error.response?.data;
  const message = body?.message ?? body?.error ?? error.message ?? 'An unexpected error occurred';

  // Password policy 400 (register, admin create, admin reset): ValidationError has a fixed
  // code, so a plain DomainError carries the BE code and the caller branches on `error.code`.
  if (status === 400 && isPasswordErrorCode(body?.code)) {
    return new DomainError(message, body.code);
  }

  // Unsupported language 400 (register, admin create, PATCH /users/me): same treatment as the
  // password codes, so the UI branches on `error.code`.
  if (status === 400 && body?.code === UserErrorCode.LANGUAGE_UNSUPPORTED) {
    return new DomainError(message, body.code);
  }

  // The member section shows its own "no permission" message for UnauthorizedError.
  if (status === 403 && isBusinessMemberAddRequest(error.config)) {
    return new UnauthorizedError();
  }

  // Every business mutation answers 403 owner_required to a caller that is neither OWNER nor ADMIN.
  // Runs before the file-route mapping so PUT|DELETE /businesses/{id}/image is not turned into a FileUploadError.
  if (status === 403 && body?.code === BusinessErrorCode.OWNER_REQUIRED) {
    return new BusinessOwnerRequiredError(message);
  }

  if (isFileRelatedRequest(error.config)) {
    const reason = FILE_UPLOAD_REASON_BY_STATUS[status];
    if (reason) return new FileUploadError(reason);
  }

  if (isAdminUserAccountsRequest(error.config)) {
    const toDomainError = ADMIN_USER_REASON_BY_STATUS[status];
    if (toDomainError) return toDomainError(message);
  }

  const contactMessageError = toContactMessageError(error.config, status, message, body);
  if (contactMessageError) return contactMessageError;

  // Must run before the generic reservation-cancel mapping, whose path regex also matches the widget cancel route.
  const widgetError = toWidgetError(error.config, status, message, body);
  if (widgetError) return widgetError;

  const calendarError = toReservationCalendarError(error.config, status, body);
  if (calendarError) return calendarError;

  if (isCancellationDeadlineRequest(error.config)) {
    const cancellationDeadlineError = toCancellationDeadlineError(status, message, body);
    if (cancellationDeadlineError) return cancellationDeadlineError;
  }

  if (isReservationCancelRequest(error.config)) {
    if (
      status === 422 &&
      body?.code === ReservationCancellationErrorCode.CANCELLATION_DEADLINE_PASSED
    ) {
      return toUnprocessableWithCode(message, body);
    }
    const toDomainError = RESERVATION_CANCEL_REASON_BY_STATUS[status];
    if (toDomainError) return toDomainError(message);
  }

  const clientApplicationError = toClientApplicationError(error.config, status, message);
  if (clientApplicationError) return clientApplicationError;

  if (isMcpConsentRevokeRequest(error.config) && status === 404) {
    const clientId = (error.config?.params as { clientId?: string } | undefined)?.clientId;
    return new NotFoundError('McpClientConsent', clientId);
  }

  if (isTokenExchangeRequest(error.config)) {
    const tokenExchangeError = toTokenExchangeError(body);
    if (tokenExchangeError) return tokenExchangeError;
  }

  if (
    status === 400 &&
    body?.code === ResourceErrorCode.NOTIFICATION_EMAIL_INVALID &&
    isResourceWriteRequest(error.config)
  ) {
    return toUnprocessableWithCode(message, body);
  }

  if (
    status === 422 &&
    body?.code === ReservationErrorCode.START_IN_PAST &&
    isReservationCreateRequest(error.config)
  ) {
    return toUnprocessableWithCode(message, body);
  }

  if (
    status === 409 &&
    body?.code === ReservationErrorCode.RESERVATION_SLOT_TAKEN &&
    isSlotTakenReservationRequest(error.config)
  ) {
    return new ReservationSlotTakenError(message);
  }

  return new ApiError(message, status, body);
}
