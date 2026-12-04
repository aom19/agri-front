import { Box, Button, Divider, Stack, Typography } from '@mui/material'

// T67: conturile de test din agri-api/seeds/test_accounts.sql (vezi seeds/README.md). Apar doar în
// modul de dezvoltare (`npm run dev`), ca să poți juca pe rând managerul care planifică și
// operatorul care execută fără să tastezi parole. Build-ul de producție nu include nimic de aici.
const PASSWORD = 'AgriTest2026!'

const ACCOUNTS = [
  { label: 'Admin', email: 'admin@agrierp.test' },
  { label: 'Manager', email: 'manager@agrierp.test' },
  { label: 'Operator 1', email: 'operator1@agrierp.test' },
  { label: 'Operator 2', email: 'operator2@agrierp.test' },
  { label: 'Operator 3', email: 'operator3@agrierp.test' },
  { label: 'Viewer', email: 'viewer@agrierp.test' },
]

type Props = {
  disabled?: boolean
  onPick: (credentials: { email: string; password: string }) => void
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
            key={account.email}
            size="small"
            variant="outlined"
            disabled={disabled}
            title={account.email}
            onClick={() => onPick({ email: account.email, password: PASSWORD })}
          >
            {account.label}
          </Button>
        ))}
      </Stack>
    </Box>
  )
}
