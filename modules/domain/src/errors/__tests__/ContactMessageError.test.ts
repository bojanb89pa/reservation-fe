import { describe, it, expect } from 'vitest';
import { ContactMessageRateLimitError, ContactMessageErrorCode } from '../ContactMessageError';
import { DomainError } from '../DomainError';

describe('ContactMessageRateLimitError', () => {
  it('carries the rate limit code and defaults the message to it', () => {
    const error = new ContactMessageRateLimitError();
    expect(error).toBeInstanceOf(DomainError);
    expect(error.code).toBe(ContactMessageErrorCode.RATE_LIMIT_EXCEEDED);
    expect(error.message).toBe(ContactMessageErrorCode.RATE_LIMIT_EXCEEDED);
    expect(error.name).toBe('ContactMessageRateLimitError');
  });

  it('keeps the backend message when given', () => {
    expect(new ContactMessageRateLimitError('Too many').message).toBe('Too many');
  });
});
