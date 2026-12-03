/** Maps backend / network errors to messages that are safe and helpful, never leaking internals. */
export class AppError extends Error {
  code?: string
  constructor(message: string, code?: string) {
    super(message)
    this.name = 'AppError'
    this.code = code
  }
}

interface PgLike { code?: string; message?: string; status?: number }

export function toAppError(err: unknown, fallback = 'Something went wrong. Please try again.'): AppError {
  if (err instanceof AppError) return err
  const e = (typeof err === 'object' && err !== null ? err : {}) as PgLike
  const msg = e.message ?? (typeof err === 'string' ? err : '')

  if (/revision_conflict/.test(msg) || e.code === '40001')
    return new AppError('This resume was changed elsewhere. Reload to get the latest version.', 'conflict')
  if (e.code === 'P0002' || /resume_not_found|version_not_found/.test(msg))
    return new AppError('That item no longer exists or you do not have access to it.', 'not_found')
  if (e.code === '54000' || /rate_limit_exceeded/.test(msg))
    return new AppError('You are doing that too often. Please wait a few minutes and try again.', 'rate_limit')
  if (e.code === '23514') return new AppError('Some of the values are not allowed. Check the form and try again.', 'invalid')
  if (e.code === '42501' || e.status === 401 || e.status === 403 || /jwt|permission denied|row-level security/i.test(msg))
    return new AppError('You do not have permission to do that. Try signing in again.', 'forbidden')
  if (/failed to fetch|network|load failed|timeout/i.test(msg))
    return new AppError('Network problem. Check your connection and try again.', 'network')
  if (/invalid login credentials/i.test(msg)) return new AppError('Incorrect email or password.', 'invalid_credentials')
  if (/email not confirmed/i.test(msg)) return new AppError('Please verify your email address before signing in.', 'email_unconfirmed')
  if (/user already registered|already been registered/i.test(msg)) return new AppError('An account with this email already exists.', 'exists')
  if (/password should be at least|weak password/i.test(msg)) return new AppError('Choose a stronger password.', 'weak_password')
  if (/rate limit|too many requests|over_email_send_rate_limit/i.test(msg))
    return new AppError('Too many attempts. Please wait a moment and try again.', 'rate_limit')
  if (/same password/i.test(msg)) return new AppError('Your new password must be different from the old one.', 'same_password')
  if (/session|refresh token|not authenticated/i.test(msg))
    return new AppError('Your session has expired. Please sign in again.', 'session_expired')
  return new AppError(fallback, e.code)
}

export const errorMessage = (err: unknown, fallback?: string): string => toAppError(err, fallback).message
