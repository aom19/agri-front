import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  Alert,
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  InputAdornment,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { LockOutlined, PersonOutlined } from '@mui/icons-material'
import { Link } from 'react-router-dom'
import { PasswordField } from '../../components'
import { useLogin } from '../../hooks/useAuth'
import { useAuthStore } from '../../store/auth.store'
import { loginSchema, toLoginRequest, type LoginForm } from '../../schemas/auth.schema'
import { getApiErrorMessage } from '../../utils/getApiErrorMessage'
import AuthLayout from './AuthLayout'
import DevLoginAccounts from './DevLoginAccounts'

export default function LoginPage() {
  const mutation = useLogin()
  const accountDisabled = useAuthStore((s) => s.accountDisabled)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { login: '', password: '' },
  })

  const onSubmit = (data: LoginForm) => mutation.mutate(toLoginRequest(data))

  return (
    <AuthLayout
      title="Bun revenit"
      subtitle="Conectează-te pentru a gestiona operațiunile de pe câmp."
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <Stack spacing={2.5}>
          {accountDisabled && mutation.isIdle && (
            <Alert severity="error" sx={{ borderRadius: 2 }}>
              Contul tău a fost dezactivat. Contactează administratorul.
            </Alert>
          )}
          {mutation.isError && (
            <Alert severity="error" sx={{ borderRadius: 2 }}>
              {getApiErrorMessage(mutation.error, 'E-mail, telefon sau parolă incorectă.')}
            </Alert>
          )}

          <TextField
            label="E-mail sau telefon"
            autoComplete="username"
            autoFocus
            fullWidth
            error={!!errors.login || mutation.isError}
            helperText={
              errors.login?.message ?? 'Operatorii fără e-mail intră cu numărul de telefon.'
            }
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <PersonOutlined sx={{ color: 'text.secondary', fontSize: 20 }} />
                  </InputAdornment>
                ),
              },
            }}
            {...register('login')}
          />

          <PasswordField
            label="Parolă"
            autoComplete="current-password"
            fullWidth
            error={!!errors.password || mutation.isError}
            helperText={errors.password?.message}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <LockOutlined sx={{ color: 'text.secondary', fontSize: 20 }} />
                  </InputAdornment>
                ),
              },
            }}
            {...register('password')}
          />

          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <FormControlLabel
              control={<Checkbox size="small" />}
              label={
                <Typography sx={{ fontSize: '0.8rem', color: 'text.secondary' }}>
                  Ține-mă conectat
                </Typography>
              }
            />
            <Button
              component={Link}
              to="/forgot-password"
              size="small"
              sx={{ fontSize: '0.8rem', textDecoration: 'none' }}
            >
              Am uitat parola
            </Button>
          </Box>

          <Button
            type="submit"
            variant="contained"
            size="large"
            fullWidth
            loading={mutation.isPending}
            sx={{
              background: 'linear-gradient(135deg, #1a5c38, #2d8653)',
              fontWeight: 600,
              transition: 'transform 0.15s, box-shadow 0.15s',
              '&:hover': {
                background: 'linear-gradient(135deg, #134a2c, #1a5c38)',
                transform: 'translateY(-1px)',
                boxShadow: '0 4px 16px rgba(26,92,56,0.3)',
              },
            }}
          >
            Conectare
          </Button>

          {import.meta.env.DEV && (
            <DevLoginAccounts
              disabled={mutation.isPending}
              onPick={(credentials) => mutation.mutate(credentials)}
            />
          )}

          <Typography
            sx={{ textAlign: 'center', color: 'text.secondary', fontSize: '0.8rem', mt: 1 }}
          >
            Nu ai un cont?{' '}
            <Button
              component={Link}
              to="/register"
              size="small"
              sx={{ fontSize: '0.8rem', p: 0, minWidth: 'auto' }}
            >
              Creează cont
            </Button>
          </Typography>
        </Stack>
      </form>
    </AuthLayout>
  )
}
