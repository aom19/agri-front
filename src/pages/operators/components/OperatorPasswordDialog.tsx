import { useState } from 'react'
import { AutorenewOutlined } from '@mui/icons-material'
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  InputAdornment,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import type { Operator } from '../../../api/operator.api'
import { temporaryPasswordSchema } from '../../../schemas/operator.schema'
import { generateTemporaryPassword } from '../../../utils/password'

type Props = {
  operator: Operator
  submitting: boolean
  onClose: () => void
  onSubmit: (password: string) => void
}

/**
 * Parola provizorie pusă de manager (T68): operatorul intră cu telefonul (sau e-mailul) și cu ea,
 * apoi e obligat s-o schimbe. Vine generată, ușor de dictat; se poate scrie și alta.
 */
export default function OperatorPasswordDialog({ operator, submitting, onClose, onSubmit }: Props) {
  const [password, setPassword] = useState(generateTemporaryPassword)
  const [error, setError] = useState<string>()
  const login = operator.phone || operator.email

  const submit = () => {
    const result = temporaryPasswordSchema.safeParse(password)
    if (!result.success) {
      setError(result.error.issues[0]?.message)
      return
    }
    onSubmit(password)
  }

  return (
    <Dialog open onClose={submitting ? undefined : onClose} fullWidth maxWidth="xs">
      <DialogTitle>Parolă provizorie · {operator.name}</DialogTitle>
      <DialogContent>
        {login ? (
          <Stack spacing={2} sx={{ mt: 0.5 }}>
            <Typography sx={{ fontSize: '0.875rem' }}>
              Spune-i operatorului să intre cu <strong>{login}</strong> și parola de mai jos. La
              prima intrare își alege parola lui.
            </Typography>
            <TextField
              label="Parolă provizorie"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value)
                setError(undefined)
              }}
              error={Boolean(error)}
              helperText={error ?? 'Generată, ușor de dictat. O poți schimba.'}
              disabled={submitting}
              autoComplete="off"
              fullWidth
              slotProps={{
                htmlInput: { spellCheck: false, style: { fontFamily: 'monospace' } },
                input: {
                  endAdornment: (
                    <InputAdornment position="end">
                      <Tooltip title="Generează alta">
                        <IconButton
                          aria-label="Generează altă parolă"
                          onClick={() => {
                            setPassword(generateTemporaryPassword())
                            setError(undefined)
                          }}
                          disabled={submitting}
                          edge="end"
                        >
                          <AutorenewOutlined fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </InputAdornment>
                  ),
                },
              }}
            />
            {operator.can_log_in && (
              <Alert severity="info">
                Operatorul are deja acces: parola lui se înlocuiește și e deconectat de pe telefon.
              </Alert>
            )}
          </Stack>
        ) : (
          <Alert severity="warning" sx={{ mt: 0.5 }}>
            Operatorul nu are telefon (nici e-mail), deci n-are cu ce intra. Completează întâi
            telefonul din „Editează”.
          </Alert>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={onClose} color="inherit" disabled={submitting}>
          Anulează
        </Button>
        {login && (
          <Button onClick={submit} variant="contained" loading={submitting}>
            Setează parola
          </Button>
        )}
      </DialogActions>
    </Dialog>
  )
}
