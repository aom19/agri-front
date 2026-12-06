import { describe, expect, it } from 'vitest'
import {
  forgotPasswordSchema,
  loginSchema,
  toLoginRequest,
  registerSchema,
  resetPasswordSchema,
  strongPasswordSchema,
} from '../auth.schema'

const messages = (result: { success: boolean; error?: { issues: { message: string }[] } }) =>
  result.success ? [] : result.error!.issues.map((i) => i.message)

describe('auth.schema', () => {
  it('validează parola puternică regulă cu regulă', () => {
    expect(strongPasswordSchema.safeParse('Parola1!').success).toBe(true)
    expect(messages(strongPasswordSchema.safeParse('short'))).toContain('Minim 8 caractere')
    expect(messages(strongPasswordSchema.safeParse('PAROLA123!'))).toContain(
      'Trebuie să conțină o literă mică'
    )
    expect(messages(strongPasswordSchema.safeParse('parola123!'))).toContain(
      'Trebuie să conțină o literă mare'
    )
    expect(messages(strongPasswordSchema.safeParse('Parolaaaa!'))).toContain(
      'Trebuie să conțină o cifră'
    )
    expect(messages(strongPasswordSchema.safeParse('Parola123'))).toContain(
      'Trebuie să conțină un caracter special'
    )
  })

  it('validează login-ul: e-mail sau telefon (T68)', () => {
    expect(loginSchema.safeParse({ login: 'ana@x.ro', password: 'x' }).success).toBe(true)
    expect(loginSchema.safeParse({ login: '+40 744 555 666', password: 'x' }).success).toBe(true)
    expect(messages(loginSchema.safeParse({ login: 'ana@', password: '' }))).toEqual([
      'E-mail sau număr de telefon invalid',
      'Parola este obligatorie',
    ])
    expect(messages(loginSchema.safeParse({ login: '0744', password: 'x' }))).toEqual([
      'E-mail sau număr de telefon invalid',
    ])
    expect(toLoginRequest({ login: 'ana@x.ro', password: 'x' })).toEqual({
      email: 'ana@x.ro',
      password: 'x',
    })
    expect(toLoginRequest({ login: '0744 555 666', password: 'x' })).toEqual({
      phone: '0744 555 666',
      password: 'x',
    })
  })

  it('cere ca parolele să coincidă la înregistrare și resetare', () => {
    const ok = { email: 'ana@x.ro', password: 'Parola1!', confirmPassword: 'Parola1!' }
    expect(registerSchema.safeParse(ok).success).toBe(true)
    const mismatch = registerSchema.safeParse({ ...ok, confirmPassword: 'Alta1!' })
    expect(mismatch.success).toBe(false)
    expect(mismatch.error!.issues[0].path).toEqual(['confirmPassword'])
    expect(mismatch.error!.issues[0].message).toBe('Parolele nu coincid')

    expect(
      resetPasswordSchema.safeParse({ password: 'Parola1!', confirmPassword: 'Parola1!' }).success
    ).toBe(true)
    expect(
      messages(resetPasswordSchema.safeParse({ password: 'Parola1!', confirmPassword: 'x' }))
    ).toContain('Parolele nu coincid')
  })

  it('validează emailul la parola uitată', () => {
    expect(forgotPasswordSchema.safeParse({ email: 'ana@x.ro' }).success).toBe(true)
    expect(forgotPasswordSchema.safeParse({ email: 'x' }).success).toBe(false)
  })
})
