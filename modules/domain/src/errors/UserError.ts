/** BE error codes (`code` field of a 400 body) for user account requests. */
export enum UserErrorCode {
  /** `language` is not a supported code (PATCH /users/me, registration, admin create). */
  LANGUAGE_UNSUPPORTED = 'error.user.language_unsupported',
}
