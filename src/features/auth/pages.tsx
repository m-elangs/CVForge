import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { MailCheck } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Checkbox, Input } from '@/components/ui/input'
import { Field, Logo } from '@/components/common/common'
import {
  forgotPasswordSchema, loginSchema, registerSchema, resetPasswordSchema,
  type LoginInput, type RegisterInput, type ResetPasswordInput,
} from '@/lib/validations/auth'
import * as auth from '@/services/auth'
import { errorMessage } from '@/lib/errors'
import { useAuthStore } from '@/stores/auth'

function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle?: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <Link to="/" className="mb-6" aria-label="CVForge home"><Logo /></Link>
      <div className="w-full max-w-md rounded-lg border border-border bg-card p-6 shadow-soft sm:p-8">
        <h1 className="text-xl font-semibold">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
        <div className="mt-6">{children}</div>
      </div>
      {footer && <div className="mt-4 text-sm text-muted-foreground">{footer}</div>}
    </div>
  )
}

function FormError({ message }: { message: string | null }) {
  if (!message) return null
  return <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive">{message}</p>
}

/** Only same-origin relative paths are allowed as post-login redirect targets (prevents open redirects). */
export function safeNext(next: string | null): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.includes('\\')) return '/dashboard'
  return next
}

export function LoginPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [error, setError] = useState<string | null>(null)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' },
  })

  const onSubmit = handleSubmit(async (values) => {
    setError(null)
    try {
      await auth.signIn(values.email, values.password)
      navigate(safeNext(params.get('next')), { replace: true })
    } catch (e) {
      setError(errorMessage(e))
    }
  })

  return (
    <AuthShell
      title="Welcome back" subtitle="Sign in to manage your resumes."
      footer={<>New to CVForge? <Link className="font-medium text-primary hover:underline" to="/register">Create an account</Link></>}
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <FormError message={error} />
        <Field label="Email" htmlFor="email" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" aria-invalid={!!errors.email} {...register('email')} />
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password?.message}>
          <Input id="password" type="password" autoComplete="current-password" aria-invalid={!!errors.password} {...register('password')} />
        </Field>
        <div className="text-right text-sm"><Link className="text-primary hover:underline" to="/forgot-password">Forgot password?</Link></div>
        <Button type="submit" loading={isSubmitting}>Sign in</Button>
      </form>
    </AuthShell>
  )
}

export function RegisterPage() {
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { fullName: '', email: '', password: '', confirmPassword: '', agree: false },
  })

  const onSubmit = handleSubmit(async (values) => {
    setError(null)
    try {
      const { needsVerification } = await auth.signUp(values)
      if (needsVerification) navigate(`/verify-email?email=${encodeURIComponent(values.email)}`, { replace: true })
      else navigate('/dashboard', { replace: true })
    } catch (e) {
      setError(errorMessage(e))
    }
  })

  return (
    <AuthShell
      title="Create your account" subtitle="Build ATS-friendly resumes in minutes."
      footer={<>Already have an account? <Link className="font-medium text-primary hover:underline" to="/login">Sign in</Link></>}
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <FormError message={error} />
        <Field label="Full name" htmlFor="fullName" error={errors.fullName?.message}>
          <Input id="fullName" autoComplete="name" aria-invalid={!!errors.fullName} {...register('fullName')} />
        </Field>
        <Field label="Email" htmlFor="email" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" aria-invalid={!!errors.email} {...register('email')} />
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password?.message} hint="At least 8 characters with upper-case, lower-case and a number.">
          <Input id="password" type="password" autoComplete="new-password" aria-invalid={!!errors.password} {...register('password')} />
        </Field>
        <Field label="Confirm password" htmlFor="confirmPassword" error={errors.confirmPassword?.message}>
          <Input id="confirmPassword" type="password" autoComplete="new-password" aria-invalid={!!errors.confirmPassword} {...register('confirmPassword')} />
        </Field>
        <div className="flex flex-col gap-1">
          <label className="flex items-start gap-2 text-sm">
            <Checkbox className="mt-0.5" {...register('agree')} aria-invalid={!!errors.agree} />
            <span>I agree to the <Link to="/terms" className="text-primary hover:underline" target="_blank">Terms</Link> and <Link to="/privacy" className="text-primary hover:underline" target="_blank">Privacy Policy</Link>.</span>
          </label>
          {errors.agree && <p role="alert" className="text-xs font-medium text-destructive">{errors.agree.message}</p>}
        </div>
        <Button type="submit" loading={isSubmitting}>Create account</Button>
      </form>
    </AuthShell>
  )
}

export function VerifyEmailPage() {
  const [params] = useSearchParams()
  const email = params.get('email')
  return (
    <AuthShell title="Check your email" footer={<Link className="text-primary hover:underline" to="/login">Back to sign in</Link>}>
      <div className="flex flex-col items-center gap-3 text-center">
        <MailCheck className="h-10 w-10 text-primary" aria-hidden />
        <p className="text-sm text-muted-foreground">
          We sent a verification link{email ? <> to <strong className="text-foreground">{email}</strong></> : null}. Open it to activate your account, then sign in.
        </p>
      </div>
    </AuthShell>
  )
}

export function ForgotPasswordPage() {
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<{ email: string }>({
    resolver: zodResolver(forgotPasswordSchema), defaultValues: { email: '' },
  })
  const onSubmit = handleSubmit(async ({ email }) => {
    setError(null)
    try { await auth.requestPasswordReset(email); setSent(true) } catch (e) { setError(errorMessage(e)) }
  })
  return (
    <AuthShell
      title="Reset your password" subtitle="Enter your email and we will send you a secure reset link."
      footer={<Link className="text-primary hover:underline" to="/login">Back to sign in</Link>}
    >
      {sent ? (
        <p role="status" className="rounded-md bg-success/10 px-3 py-3 text-sm text-success">
          If an account exists for that email, a reset link is on its way. The link expires after a short time.
        </p>
      ) : (
        <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
          <FormError message={error} />
          <Field label="Email" htmlFor="email" error={errors.email?.message}>
            <Input id="email" type="email" autoComplete="email" aria-invalid={!!errors.email} {...register('email')} />
          </Field>
          <Button type="submit" loading={isSubmitting}>Send reset link</Button>
        </form>
      )}
    </AuthShell>
  )
}

export function ResetPasswordPage() {
  const navigate = useNavigate()
  const { user, loading, recovering } = useAuthStore()
  const [error, setError] = useState<string | null>(null)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema), defaultValues: { password: '', confirmPassword: '' },
  })
  const onSubmit = handleSubmit(async ({ password }) => {
    setError(null)
    try {
      await auth.updatePassword(password)
      toast.success('Password updated')
      navigate('/dashboard', { replace: true })
    } catch (e) { setError(errorMessage(e)) }
  })

  if (!loading && !user && !recovering) {
    return (
      <AuthShell title="Link expired" footer={<Link className="text-primary hover:underline" to="/login">Back to sign in</Link>}>
        <p className="text-sm text-muted-foreground">This reset link is invalid or has expired. <Link className="text-primary hover:underline" to="/forgot-password">Request a new one</Link>.</p>
      </AuthShell>
    )
  }
  return (
    <AuthShell title="Choose a new password">
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <FormError message={error} />
        <Field label="New password" htmlFor="password" error={errors.password?.message}>
          <Input id="password" type="password" autoComplete="new-password" aria-invalid={!!errors.password} {...register('password')} />
        </Field>
        <Field label="Confirm new password" htmlFor="confirmPassword" error={errors.confirmPassword?.message}>
          <Input id="confirmPassword" type="password" autoComplete="new-password" aria-invalid={!!errors.confirmPassword} {...register('confirmPassword')} />
        </Field>
        <Button type="submit" loading={isSubmitting}>Update password</Button>
      </form>
    </AuthShell>
  )
}
