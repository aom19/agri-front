import { Link as RouterLink } from 'react-router-dom'
import { Link, Typography } from '@mui/material'
import type { FieldCropWork } from '../../../api/crops.api'
import { formatDate } from '../../../utils/dateFormat'

/** Lucrările culturii, cu link la fiecare; se deschid în altă filă, ca dialogul să nu se piardă. */
export default function CropWorksList({ works }: { works: FieldCropWork[] }) {
  return (
    <>
      {works.map((work) => (
        <Typography key={work.id} sx={{ fontSize: '0.82rem' }}>
          <Link
            component={RouterLink}
            to={`/field-operations/${work.id}`}
            target="_blank"
            rel="noopener"
            color="inherit"
          >
            {work.name}
          </Link>
          {work.status === 'in_progress'
            ? ', în lucru'
            : `, planificată${work.planned_start_at ? ` pe ${formatDate(work.planned_start_at)}` : ''}`}
        </Typography>
      ))}
    </>
  )
}
