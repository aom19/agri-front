import { useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Card,
  Grid,
  List,
  ListItemButton,
  ListItemText,
  MenuItem,
  Skeleton,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material'
import { useSalePriceHistory } from '../../../hooks/useSales'
import { resourceUnitLabel } from '../../../schemas/resource.schema'
import { formatDate, formatIsoDay } from '../../../utils/dateFormat'
import { formatDecimal } from '../../reports/reportUtils'
import SalePriceChart from './SalePriceChart'
import { formatMoney, latestPrice, type Currency } from './salePrices.helpers'

const toggleSx = { textTransform: 'none', px: 2 } as const

/**
 * Tabul „Prețuri de piață” (T82): în stânga produsele care se vând, în dreapta prețul pe luni al
 * celui ales: piața din România (Comisia Europeană, în euro sau în lei la cursul BNM) și
 * vânzările fermei, pentru anul curent sau anul trecut.
 */
export default function SalePricesTab() {
  const theme = useTheme()
  const compact = useMediaQuery(theme.breakpoints.down('md'))
  const { data, isPending, isError, refetch } = useSalePriceHistory()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [yearChoice, setYearChoice] = useState<'current' | 'previous'>('current')
  const [currency, setCurrency] = useState<Currency>('lei')

  const resources = data?.resources ?? []
  const years = data?.years ?? []
  const currentYear = years.at(-1) ?? new Date().getFullYear()
  const year = yearChoice === 'current' ? currentYear : currentYear - 1
  // implicit, primul produs cu preț de piață
  const selected =
    resources.find((resource) => resource.key === selectedId) ??
    resources.find((resource) => resource.market_product) ??
    resources[0] ??
    null
  const rate = data?.latest_rate ?? null

  const controls = (
    <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
      <ToggleButtonGroup
        exclusive
        size="small"
        value={yearChoice}
        onChange={(_, value: 'current' | 'previous' | null) => value && setYearChoice(value)}
        aria-label="Anul"
      >
        <ToggleButton value="current" sx={toggleSx}>
          Anul curent ({currentYear})
        </ToggleButton>
        <ToggleButton value="previous" sx={toggleSx}>
          Anul trecut ({currentYear - 1})
        </ToggleButton>
      </ToggleButtonGroup>
      <ToggleButtonGroup
        exclusive
        size="small"
        value={currency}
        onChange={(_, value: Currency | null) => value && setCurrency(value)}
        aria-label="Moneda"
      >
        <ToggleButton value="eur" sx={toggleSx}>
          Euro
        </ToggleButton>
        <ToggleButton value="lei" sx={toggleSx}>
          Lei
        </ToggleButton>
      </ToggleButtonGroup>
    </Stack>
  )

  if (isPending) {
    return (
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, md: 4 }}>
          <Skeleton variant="rounded" height={360} />
        </Grid>
        <Grid size={{ xs: 12, md: 8 }}>
          <Skeleton variant="rounded" height={360} />
        </Grid>
      </Grid>
    )
  }
  if (isError) {
    return (
      <Card sx={{ p: 3 }}>
        <Typography sx={{ mb: 1 }}>Nu am putut încărca prețurile.</Typography>
        <Button onClick={() => refetch()}>Încearcă din nou</Button>
      </Card>
    )
  }
  if (!selected) {
    return (
      <Card sx={{ p: 3, textAlign: 'center', color: 'text.secondary' }}>
        Catalogul de culturi e gol. Adaugă culturile în Culturi; prețurile pieței și vânzările tale
        apar aici pentru fiecare.
      </Card>
    )
  }

  return (
    <>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1.5}
        sx={{ alignItems: { sm: 'center' }, justifyContent: 'space-between', mb: 2 }}
      >
        <Typography component="h2" sx={{ fontWeight: 700, fontSize: '1.1rem' }}>
          Prețul pieței și prețurile tale
        </Typography>
        {controls}
      </Stack>

      {!data.market_updated_at && (
        <Alert severity="info" sx={{ mb: 2 }}>
          Prețurile pieței nu au fost încă preluate. Serverul le aduce automat de la Comisia
          Europeană când are acces la internet; până atunci vezi doar vânzările tale.
        </Alert>
      )}

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, md: 4, lg: 3 }}>
          {compact ? (
            <TextField
              select
              fullWidth
              size="small"
              label="Produsul"
              value={selected.key}
              onChange={(event) => setSelectedId(event.target.value)}
            >
              {resources.map((resource) => (
                <MenuItem key={resource.key} value={resource.key}>
                  {resource.name}
                </MenuItem>
              ))}
            </TextField>
          ) : (
            <Card>
              <List dense disablePadding aria-label="Produse de vânzare">
                {resources.map((resource) => {
                  const price = latestPrice(resource, currency)
                  const unit = resourceUnitLabel(resource.unit)
                  return (
                    <ListItemButton
                      key={resource.key}
                      selected={resource.key === selected.key}
                      onClick={() => setSelectedId(resource.key)}
                      divider
                    >
                      <ListItemText
                        primary={resource.name}
                        secondary={
                          resource.resource_id == null
                            ? 'Fără resursă de recoltă'
                            : `În stoc: ${formatDecimal(resource.stock_quantity, 1)} ${unit}`
                        }
                        slotProps={{ primary: { sx: { fontWeight: 600 } } }}
                      />
                      <Typography
                        sx={{ fontSize: '0.85rem', fontWeight: 600, whiteSpace: 'nowrap', ml: 1 }}
                      >
                        {price == null ? '–' : `${formatMoney(price, currency)}/${unit}`}
                      </Typography>
                    </ListItemButton>
                  )
                })}
              </List>
            </Card>
          )}
        </Grid>
        <Grid size={{ xs: 12, md: 8, lg: 9 }}>
          <SalePriceChart
            resource={selected}
            year={year}
            currency={currency}
            eurRate={rate?.eur_mdl ?? null}
          />
        </Grid>
      </Grid>

      <Box sx={{ mt: 1.5, color: 'text.secondary', fontSize: '0.75rem' }}>
        <div>Piața: {data.market_source}.</div>
        <div>
          {rate
            ? `1 € = ${formatDecimal(rate.eur_mdl, 4)} lei (BNM, ${formatIsoDay(rate.date)}). `
            : ''}
          {data.market_updated_at
            ? `Prețuri preluate la ${formatDate(data.market_updated_at)}. `
            : ''}
          Vânzările tale: media lunii, ponderată cu cantitatea; în euro la cursul mediu al lunii.
        </div>
      </Box>
    </>
  )
}
