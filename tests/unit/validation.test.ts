import { describe, expect, it } from 'vitest'
import { loginSchema, registerSchema, resetPasswordSchema } from '@/lib/validations/auth'
import { experienceSchema, optionalUrl, personalSchema, resumeMetaSchema } from '@/lib/validations/resume'
import { sectionFactories } from '@/lib/utilities/resume'

describe('auth validation', () => {
  const valid = { fullName: 'Jane Doe', email: 'jane@example.com', password: 'Passw0rdX', confirmPassword: 'Passw0rdX', agree: true }

  it('accepts a valid registration', () => {
    expect(registerSchema.safeParse(valid).success).toBe(true)
  })
  it('rejects weak passwords', () => {
    expect(registerSchema.safeParse({ ...valid, password: 'short', confirmPassword: 'short' }).success).toBe(false)
    expect(registerSchema.safeParse({ ...valid, password: 'alllowercase1', confirmPassword: 'alllowercase1' }).success).toBe(false)
  })
  it('rejects mismatched confirmation with a message on confirmPassword', () => {
    const r = registerSchema.safeParse({ ...valid, confirmPassword: 'Different1' })
    expect(r.success).toBe(false)
    if (!r.success) expect(r.error.issues[0]?.path).toEqual(['confirmPassword'])
  })
  it('requires terms agreement', () => {
    expect(registerSchema.safeParse({ ...valid, agree: false }).success).toBe(false)
  })
  it('validates login email', () => {
    expect(loginSchema.safeParse({ email: 'nope', password: 'x' }).success).toBe(false)
    expect(loginSchema.safeParse({ email: 'a@b.co', password: 'x' }).success).toBe(true)
  })
  it('validates reset password', () => {
    expect(resetPasswordSchema.safeParse({ password: 'Passw0rdX', confirmPassword: 'Passw0rdX' }).success).toBe(true)
    expect(resetPasswordSchema.safeParse({ password: 'Passw0rdX', confirmPassword: 'nope' }).success).toBe(false)
  })
})

describe('resume validation', () => {
  it('allows empty optional URLs and rejects javascript: URLs', () => {
    expect(optionalUrl.safeParse('').success).toBe(true)
    expect(optionalUrl.safeParse('https://github.com/me').success).toBe(true)
    expect(optionalUrl.safeParse('javascript:alert(1)').success).toBe(false)
  })
  it('allows an incomplete personal section', () => {
    const r = personalSchema.safeParse({ fullName: '', title: '', email: '', phone: '', location: '', linkedin: '', github: '', portfolio: '', website: '' })
    expect(r.success).toBe(true)
  })
  it('rejects invalid email and phone', () => {
    const base = { fullName: '', title: '', email: 'bad', phone: '', location: '', linkedin: '', github: '', portfolio: '', website: '' }
    expect(personalSchema.safeParse(base).success).toBe(false)
    expect(personalSchema.safeParse({ ...base, email: '', phone: 'abc' }).success).toBe(false)
  })
  it('rejects experience that ends before it starts, unless current', () => {
    const e = { ...sectionFactories.experience(), startDate: '2022-05', endDate: '2021-01' }
    expect(experienceSchema.safeParse(e).success).toBe(false)
    expect(experienceSchema.safeParse({ ...e, current: true }).success).toBe(true)
  })
  it('requires a resume title', () => {
    expect(resumeMetaSchema.safeParse({ title: '  ', targetPosition: '', targetCompany: '' }).success).toBe(false)
  })
})
