import { useState } from 'react'
import { Autocomplete, Box, CircularProgress, TextField, Typography } from '@mui/material'
import type { GeoPlace } from '../../../api/settings.api'
import { usePlaceSearch } from '../../../hooks/useFarmSettings'
import { useDebouncedValue } from '../../../hooks/useDebouncedValue'

function placeDetails(place: GeoPlace) {
  return [place.region, place.country].filter(Boolean).join(', ')
}

/** Caută o localitate după nume și întoarce coordonatele ei. */
export default function PlaceSearchField({ onSelect }: { onSelect: (place: GeoPlace) => void }) {
  const [input, setInput] = useState('')
  const query = useDebouncedValue(input, 350)
  const { data: places = [], isFetching, isError } = usePlaceSearch(query)
  const tooShort = input.trim().length < 2

  return (
    <Autocomplete<GeoPlace>
      options={tooShort ? [] : places}
      filterOptions={(options) => options}
      getOptionLabel={(place) => place.name}
      isOptionEqualToValue={(a, b) => a.latitude === b.latitude && a.longitude === b.longitude}
      inputValue={input}
      onInputChange={(_, value, reason) => {
        if (reason !== 'reset') setInput(value)
      }}
      onChange={(_, place) => {
        if (!place) return
        onSelect(place)
        setInput('')
      }}
      value={null}
      loading={isFetching}
      noOptionsText={
        tooShort
          ? 'Scrie cel puțin 2 litere'
          : isError
            ? 'Căutarea nu merge acum; scrie coordonatele de mână'
            : 'Nicio localitate găsită'
      }
      loadingText="Se caută…"
      renderOption={(props, place) => {
        const { key, ...rest } = props
        return (
          <Box component="li" key={key} {...rest}>
            <Box>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                {place.name}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {placeDetails(place)} · {place.latitude.toFixed(4)}, {place.longitude.toFixed(4)}
              </Typography>
            </Box>
          </Box>
        )
      }}
      renderInput={(params) => (
        <TextField
          {...params}
          label="Caută localitatea"
          placeholder="ex. Cahul, Cantemir, Leova"
          slotProps={{
            ...params.slotProps,
            input: {
              ...params.slotProps.input,
              endAdornment: (
                <>
                  {isFetching && <CircularProgress size={16} />}
                  {params.slotProps.input.endAdornment}
                </>
              ),
            },
          }}
        />
      )}
    />
  )
}
