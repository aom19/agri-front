import { Link as RouterLink } from 'react-router-dom'
import { Link } from '@mui/material'
import { useHasPermission } from '../hooks/usePermissions'

type Props = {
  fieldId: string | null | undefined
  name: string
}

/** Numele terenului, ca legătură spre pagina lui (T48); fără drept de citire pe terenuri, text simplu. */
export default function FieldLink({ fieldId, name }: Props) {
  const canRead = useHasPermission('fields:read')
  if (!fieldId || !canRead) return <>{name}</>
  return (
    <Link
      component={RouterLink}
      to={`/fields/${fieldId}`}
      underline="hover"
      color="inherit"
      sx={{ fontWeight: 'inherit' }}
      onClick={(event) => event.stopPropagation()}
    >
      {name}
    </Link>
  )
}
