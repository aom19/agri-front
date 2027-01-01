import { useNavigate } from 'react-router-dom'
import {
  Alert,
  Box,
  Card,
  CardContent,
  CircularProgress,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material'
import ResponsiveTable from '../../../components/ResponsiveTable'
import { usePlannedNeeds } from '../../../hooks/useResources'
import { resourceUnitLabel } from '../../../schemas/resource.schema'
import { formatDate } from '../../../utils/dateFormat'
import { resourceCategoryLabel } from '../../../utils/resourceCategories'
import { formatStockQuantity } from '../../../utils/stockMovements'

/** Ce cer toate lucrările planificate, adunat pe resursă, și cât mai trebuie cumpărat (T153). */
export default function PlannedNeedsTab() {
  const navigate = useNavigate()
  const { data: needs, isPending, isError } = usePlannedNeeds()

  if (isPending) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
        <CircularProgress size={28} />
      </Box>
    )
  }
  if (isError) return <Alert severity="error">Nu am putut calcula necesarul.</Alert>
  if (needs.length === 0) {
    return (
      <Alert severity="info">
        Nicio lucrare planificată nu cere resurse. Necesarul apare când planifici lucrări cu un
        template care are resurse în normă.
      </Alert>
    )
  }

  const missing = needs.filter((need) => need.missing > 0)
  return (
    <>
      <Alert severity={missing.length > 0 ? 'warning' : 'success'} sx={{ mb: 2 }}>
        {missing.length === 0
          ? 'Stocul de acum ajunge pentru toate lucrările planificate.'
          : missing.length === 1
            ? `${missing[0].resource_name} nu ajunge pentru lucrările planificate.`
            : `${missing.length} resurse nu ajung pentru lucrările planificate.`}
      </Alert>
      <Card>
        <CardContent sx={{ p: { xs: 0, sm: 2 }, '&:last-child': { pb: { xs: 0, sm: 2 } } }}>
          <Box sx={{ overflowX: 'auto' }}>
            <ResponsiveTable size="small" cardsBelow="md">
              <TableHead>
                <TableRow>
                  <TableCell>Nume</TableCell>
                  <TableCell>Categorie</TableCell>
                  <TableCell align="right">Necesar</TableCell>
                  <TableCell align="right">În stoc</TableCell>
                  <TableCell align="right">De cumpărat</TableCell>
                  <TableCell>Nu mai ajunge din</TableCell>
                  <TableCell align="right">Lucrări</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {needs.map((need) => {
                  const unit = resourceUnitLabel(need.unit)
                  return (
                    <TableRow
                      key={need.resource_id}
                      hover
                      onClick={() => navigate(`/resources/${need.resource_id}?tab=planned`)}
                      sx={{ cursor: 'pointer' }}
                    >
                      <TableCell sx={{ fontWeight: 600 }}>{need.resource_name}</TableCell>
                      <TableCell>{resourceCategoryLabel(need.category)}</TableCell>
                      <TableCell align="right">
                        {formatStockQuantity(need.needed)} {unit}
                      </TableCell>
                      <TableCell align="right">
                        {formatStockQuantity(need.stock)} {unit}
                      </TableCell>
                      <TableCell
                        align="right"
                        sx={need.missing > 0 ? { color: 'error.main', fontWeight: 700 } : undefined}
                      >
                        {need.missing > 0 ? `${formatStockQuantity(need.missing)} ${unit}` : '–'}
                      </TableCell>
                      <TableCell>{formatDate(need.short_from, '–')}</TableCell>
                      <TableCell align="right">{need.works}</TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </ResponsiveTable>
          </Box>
        </CardContent>
      </Card>
      <Typography sx={{ color: 'text.secondary', fontSize: '0.8rem', mt: 1 }}>
        Norma × suprafața planificată, pentru lucrările planificate și în lucru. Motorina lucrărilor
        în lucru nu se mai numără, pentru că vine din alimentări.
      </Typography>
    </>
  )
}
