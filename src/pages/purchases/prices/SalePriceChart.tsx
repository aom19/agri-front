import { Alert, Box, Card, Stack, Typography } from '@mui/material'
import { LineChart } from '@mui/x-charts/LineChart'
import { ChartsReferenceLine } from '@mui/x-charts/ChartsReferenceLine'
import type { SalePriceResource } from '../../../api/sales.api'
import { resourceUnitLabel } from '../../../schemas/resource.schema'
import { formatIsoDay } from '../../../utils/dateFormat'
import { NEUTRAL_INK, SERIES_COLORS, formatDecimal } from '../../reports/reportUtils'
import { MONTH_LABELS, formatMoney, monthlyValues, type Currency } from './salePrices.helpers'

function Fact({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography sx={{ fontSize: '0.72rem', color: 'text.secondary' }}>{label}</Typography>
      <Typography sx={{ fontSize: '0.95rem', fontWeight: 600 }}>{value}</Typography>
      {hint && <Typography sx={{ fontSize: '0.7rem', color: 'text.secondary' }}>{hint}</Typography>}
    </Box>
  )
}

const average = (values: (number | null)[]) => {
  const known = values.filter((value): value is number => value != null)
  return known.length ? known.reduce((sum, value) => sum + value, 0) / known.length : null
}

/**
 * Prețul unei resurse pe lunile anului ales (T82): media pieței din România și prețul obținut
 * de fermă, cu costul mediu din stoc ca linie de referință.
 */
export default function SalePriceChart({
  resource,
  year,
  currency,
  eurRate,
}: {
  resource: SalePriceResource
  year: number
  currency: Currency
  /** cursul BNM folosit pentru costul mediu (ținut în lei) când graficul e în euro */
  eurRate: number | null
}) {
  const unit = resourceUnitLabel(resource.unit)
  const hasResource = resource.resource_id != null
  const money = (value: number | null | undefined) => formatMoney(value, currency)
  const perUnit = (value: number | null | undefined) =>
    value == null ? '–' : `${money(value)}/${unit}`

  const market = resource.market_product
    ? monthlyValues(resource, year, 'market', currency)
    : Array<number | null>(12).fill(null)
  const farm = monthlyValues(resource, year, 'farm', currency)
  const hasMarket = market.some((value) => value != null)
  const hasFarm = farm.some((value) => value != null)

  const averageCost =
    resource.average_cost > 0
      ? currency === 'eur'
        ? eurRate
          ? resource.average_cost / eurRate
          : null
        : resource.average_cost
      : null
  const lastMarket = currency === 'eur' ? resource.last_market_eur : resource.last_market_lei
  const lastFarm = currency === 'eur' ? resource.last_farm_eur : resource.last_farm_lei
  const sold = resource.months
    .filter((month) => month.year === year)
    .reduce((sum, month) => sum + month.farm_quantity, 0)

  // costul mediu intră în scară, ca linia lui să se vadă și când e sub toate prețurile
  const scale = [...market, ...farm, averageCost].filter((value): value is number => value != null)
  const yMin = scale.length ? Math.floor(Math.min(...scale) * 0.9) : undefined
  const yMax = scale.length ? Math.ceil(Math.max(...scale) * 1.05) : undefined
  const formatter = (value: number | null) => perUnit(value)

  const series = [
    ...(hasMarket
      ? [
          {
            id: 'market',
            data: market,
            label: `Piața (${resource.market_label})`,
            color: SERIES_COLORS[0],
            valueFormatter: formatter,
          },
        ]
      : []),
    ...(hasFarm
      ? [
          {
            id: 'farm',
            data: farm,
            label: 'Vânzările tale',
            color: SERIES_COLORS[1],
            valueFormatter: formatter,
            showMark: true,
          },
        ]
      : []),
  ]

  return (
    <Card sx={{ p: { xs: 2, md: 2.5 } }} component="section" aria-label={resource.name}>
      <Typography component="h3" sx={{ fontWeight: 700, fontSize: '1.05rem' }}>
        {resource.name}
      </Typography>
      <Typography sx={{ fontSize: '0.8rem', color: 'text.secondary', mb: 1.5 }}>
        Prețul mediu pe lună în {year}, {currency === 'eur' ? '€' : 'lei'}/{unit}
        {resource.resource_name && resource.resource_name !== resource.name
          ? ` · stocul: ${resource.resource_name}`
          : ''}
      </Typography>

      <Stack direction="row" spacing={3} useFlexGap sx={{ flexWrap: 'wrap', mb: 1.5 }}>
        {resource.market_product && (
          <Fact
            label="Piața acum"
            value={perUnit(lastMarket)}
            hint={
              resource.last_market_week
                ? `săptămâna până la ${formatIsoDay(resource.last_market_week)}`
                : undefined
            }
          />
        )}
        {resource.market_product && (
          <Fact label={`Media pieței în ${year}`} value={perUnit(average(market))} />
        )}
        {hasResource && (
          <>
            <Fact
              label="Ultima ta vânzare"
              value={perUnit(lastFarm)}
              hint={
                resource.last_farm_sale_date
                  ? formatIsoDay(resource.last_farm_sale_date)
                  : undefined
              }
            />
            <Fact
              label="În stoc"
              value={`${formatDecimal(resource.stock_quantity, 1)} ${unit}`}
              hint={
                resource.market_product && lastMarket != null && resource.stock_quantity > 0
                  ? `≈ ${money(resource.stock_quantity * lastMarket)} la prețul pieței`
                  : undefined
              }
            />
            <Fact label="Cost mediu" value={perUnit(averageCost)} />
            <Fact label={`Vândut în ${year}`} value={`${formatDecimal(sold, 1)} ${unit}`} />
          </>
        )}
      </Stack>

      {!hasResource && (
        <Alert severity="info" variant="outlined" sx={{ mb: 1.5, py: 0 }}>
          Cultura nu are încă o resursă de recoltă: vezi doar prețul pieței. Stocul și vânzările
          apar după prima recoltă înregistrată.
        </Alert>
      )}

      {!resource.market_product && (
        <Alert severity="info" variant="outlined" sx={{ mb: 1.5, py: 0 }}>
          Pentru acest produs nu există un preț public de piață; graficul arată doar vânzările tale.
        </Alert>
      )}

      {series.length === 0 ? (
        <Typography
          sx={{ fontSize: '0.85rem', color: 'text.secondary', py: 6, textAlign: 'center' }}
        >
          Niciun preț în {year}.
        </Typography>
      ) : (
        <LineChart
          xAxis={[{ scaleType: 'point', data: MONTH_LABELS, tickLabelStyle: { fontSize: 11 } }]}
          yAxis={[
            {
              min: yMin,
              max: yMax,
              valueFormatter: (value: number) => formatDecimal(value, 0),
              width: 52,
            },
          ]}
          series={series}
          height={300}
          grid={{ horizontal: true }}
          slotProps={{
            legend: { position: { vertical: 'top', horizontal: 'end' }, direction: 'horizontal' },
          }}
          margin={{ left: 0, right: 12, top: 8 }}
        >
          {averageCost != null && (
            <ChartsReferenceLine
              y={averageCost}
              label="cost mediu"
              labelAlign="start"
              lineStyle={{ stroke: NEUTRAL_INK, strokeDasharray: '4 4', strokeWidth: 1 }}
              labelStyle={{ fontSize: 11, fill: NEUTRAL_INK }}
            />
          )}
        </LineChart>
      )}
    </Card>
  )
}
