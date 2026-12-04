/** BE message keys of the resource management endpoints. */
export enum ResourceErrorCode {
  /** 400 on create/update resource: invalid email or longer than 320 characters. */
  NOTIFICATION_EMAIL_INVALID = 'error.resource.notification_email_invalid',
}
