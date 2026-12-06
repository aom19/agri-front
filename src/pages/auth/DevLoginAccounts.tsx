import { Box, Button, Divider, Stack, Typography } from '@mui/material'
import type { LoginRequest } from '../../api/auth.api'
import { toLoginRequest } from '../../schemas/auth.schema'

// T67: conturile de test din agri-api/seeds/test_accounts.sql (vezi seeds/README.md). Apar doar în
// modul de dezvoltare (`npm run dev`), ca să poți juca pe rând managerul care planifică și
// operatorul care execută fără să tastezi parole. Build-ul de producție nu include nimic de aici.
const PASSWORD = 'AgriTest2026!'

const ACCOUNTS: { label: string; login: string }[] = [
  { label: 'Admin', login: 'admin@agrierp.test' },
  { label: 'Manager', login: 'manager@agrierp.test' },
  { label: 'Operator 1', login: 'operator1@agrierp.test' },
  { label: 'Operator 2', login: 'operator2@agrierp.test' },
  { label: 'Operator 3', login: 'operator3@agrierp.test' },
  // T68: operatorul fără e-mail intră cu telefonul
  { label: 'Operator telefon', login: '0700 000 014' },
  { label: 'Viewer', login: 'viewer@agrierp.test' },
]

type Props = {
  disabled?: boolean
  onPick: (credentials: LoginRequest) => void
}

export default function DevLoginAccounts({ disabled, onPick }: Props) {
  return (
    <Box>
      <Divider sx={{ mb: 1.5 }}>
        <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
          Intră ca… (doar în dezvoltare)
        </Typography>
      </Divider>
      <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 1, justifyContent: 'center' }}>
        {ACCOUNTS.map((account) => (
          <Button
            key={account.login}
            size="small"
            variant="outlined"
            disabled={disabled}
            title={account.login}
            onClick={() => onPick(toLoginRequest({ login: account.login, password: PASSWORD }))}
          >
            {account.label}
          </Button>
        ))}
      </Stack>
    </Box>
  )
}
