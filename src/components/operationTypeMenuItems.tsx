import { ListSubheader, MenuItem } from '@mui/material'
import {
  operationGroupFilterValue,
  operationGroupOptions,
  operationTypesOfGroup,
} from '../schemas/operation.schema'

// MUI Select caută valoarea aleasă printre copiii lui direcți, deci elementele sunt întoarse ca
// listă (nu într-un Fragment sau într-o componentă).

const groupHeaderSx = { lineHeight: '32px', fontWeight: 700, color: 'text.secondary' }

/**
 * Lucrările pentru un formular, grupate: grupa e un titlu care nu se poate alege, lucrările ei
 * vin dedesubt.
 */
export function operationTypeMenuItems() {
  return operationGroupOptions.flatMap((group) => [
    <ListSubheader key={`group-${group.value}`} sx={groupHeaderSx}>
      {group.label}
    </ListSubheader>,
    ...operationTypesOfGroup(group.value).map((type) => (
      <MenuItem key={type.value} value={type.value} sx={{ pl: 3 }}>
        {type.label}
      </MenuItem>
    )),
  ])
}

/**
 * Lucrările pentru un filtru: o grupă cu mai multe lucrări se poate alege întreagă („Recoltare,
 * toate”), iar lucrările ei apar dedesubt; o grupă cu o singură lucrare e doar lucrarea.
 */
export function operationFilterMenuItems() {
  return operationGroupOptions.flatMap((group) => {
    const types = operationTypesOfGroup(group.value)
    if (types.length === 1) {
      return [
        <MenuItem key={types[0].value} value={types[0].value} sx={{ fontWeight: 600 }}>
          {types[0].label}
        </MenuItem>,
      ]
    }
    return [
      <MenuItem
        key={`group-${group.value}`}
        value={operationGroupFilterValue(group.value)}
        sx={{ fontWeight: 600 }}
      >
        {group.label}, toate
      </MenuItem>,
      ...types.map((type) => (
        <MenuItem key={type.value} value={type.value} sx={{ pl: 4 }}>
          {type.label}
        </MenuItem>
      )),
    ]
  })
}
