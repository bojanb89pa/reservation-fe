import type { Role } from './Role';

export type UserStatus = 'ACTIVE' | 'INACTIVE' | 'BLOCKED';

export interface User {
  id: string | null;
  email: string;
  firstName: string;
  lastName: string;
  roles: Role[];
  enabled: boolean | null;
  /**
   * Administrative account state, independent from `enabled` (which historically tracks
   * self-service email activation). The two are not guaranteed to be in sync.
   */
  status: UserStatus;
  /** Relative path such as "/auth/users/<id>/profile-picture", or null when there is no image. */
  profilePictureUrl: string | null;
  /**
   * BCP 47 language code chosen by the user (e.g. "sr", "en"); null = not set (BE then uses `en`).
   * The BE always returns it; optional here per the arch decision on ticket #618 so existing
   * literals keep compiling. Narrow with `toUserLanguage` before using it as a UI language.
   */
  language?: string | null;
}

export interface UserRegistration {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  /**
   * Language for the account and the activation email. Omitted/null → BE falls back to
   * `Accept-Language` (first supported by `q`), then `en`. Unsupported → 400
   * `UserErrorCode.LANGUAGE_UNSUPPORTED`.
   */
  language?: string | null;
}

export interface SetProfilePictureCommand {
  uploadId: string;
}

/**
 * Self-service profile change (PATCH /auth/users/me). Both name fields are required and must not
 * be blank, so a language-only change resends the current names.
 */
export interface UpdateOwnProfileCommand {
  firstName: string;
  lastName: string;
  /** Omitted/null = language is not changed. Unsupported → 400 `UserErrorCode.LANGUAGE_UNSUPPORTED`. */
  language?: string | null;
}

export interface AdminCreateUserCommand {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  roles: Role[];
  /** Omitted/null leaves the account without a language. Unsupported → 400 `UserErrorCode.LANGUAGE_UNSUPPORTED`. */
  language?: string | null;
}

export interface AdminUpdateUserCommand {
  email: string;
  firstName: string;
  lastName: string;
  roles: Role[];
}

// WARNING: BLOCKED may need a reason/audit field later per BE brief note — same contract for now, verify before merging
export interface UpdateUserStatusCommand {
  status: UserStatus;
}

export interface ResetUserPasswordCommand {
  newPassword: string;
}
