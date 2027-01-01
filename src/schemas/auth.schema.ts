import { z } from 'zod'
import type { LoginRequest } from '../api/auth.api'

export const strongPasswordSchema = z
  .string()
  .min(8, 'Minim 8 caractere')
  .regex(/[a-z]/, 'Trebuie să conțină o literă mică')
  .regex(/[A-Z]/, 'Trebuie să conțină o literă mare')
  .regex(/[0-9]/, 'Trebuie să conțină o cifră')
  .regex(/[^a-zA-Z0-9]/, 'Trebuie să conțină un caracter special')

/** Un login cu „@” e e-mail; altfel e număr de telefon (T68). */
export const isEmailLogin = (login: string) => login.includes('@')

const phoneDigits = (value: string) => value.replace(/\D/g, '').length

export const loginSchema = z.object({
  login: z
    .string()
    .trim()
    .min(1, 'Scrie e-mailul sau numărul de telefon')
    .refine(
      (value) =>
        isEmailLogin(value) ? z.string().email().safeParse(value).success : phoneDigits(value) >= 6,
      { message: 'E-mail sau număr de telefon invalid' }
    ),
  password: z.string().min(1, 'Parola este obligatorie'),
})

export const registerSchema = z
  .object({
    email: z.string().trim().email('Adresa de email invalidă'),
    password: strongPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Parolele nu coincid',
    path: ['confirmPassword'],
  })

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Adresa de email invalidă'),
})

export const resetPasswordSchema = z
  .object({
    password: strongPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Parolele nu coincid',
    path: ['confirmPassword'],
  })

export type LoginForm = z.infer<typeof loginSchema>

/** Cererea de login: câmpul unic al formularului merge ca e-mail sau ca telefon. */
export function toLoginRequest({ login, password }: LoginForm): LoginRequest {
  return isEmailLogin(login) ? { email: login, password } : { phone: login, password }
}
export type RegisterForm = z.infer<typeof registerSchema>
export type ForgotPasswordForm = z.infer<typeof forgotPasswordSchema>
export type ResetPasswordForm = z.infer<typeof resetPasswordSchema>
