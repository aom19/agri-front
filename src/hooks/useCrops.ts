import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  cropsApi,
  type CropPayload,
  type CropVarietyFilter,
  type CropVarietyPayload,
  type FieldCropClosePayload,
  type FieldCropFilter,
  type FieldCropPayload,
  type SeasonPayload,
} from '../api/crops.api'
import { useAuthStore } from '../store/auth.store'

export const SEASONS_KEY = ['seasons']
export const CROPS_KEY = ['crops']
export const CROP_VARIETIES_KEY = ['crop-varieties']
export const FIELD_CROPS_KEY = ['field-crops']

function useAuthReady() {
  const initialized = useAuthStore((state) => state.initialized)
  const accessToken = useAuthStore((state) => state.accessToken)
  return initialized && !!accessToken
}

export function useSeasons() {
  const ready = useAuthReady()
  return useQuery({
    queryKey: SEASONS_KEY,
    queryFn: cropsApi.getSeasons,
    enabled: ready,
    staleTime: 60 * 1000,
  })
}

export function useCrops(enabled = true) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: CROPS_KEY,
    queryFn: cropsApi.getCrops,
    enabled: ready && enabled,
    staleTime: 5 * 60 * 1000,
  })
}

/** Hibrizii și soiurile din catalog; implicit doar cei nearhivați. */
export function useCropVarieties(filter: CropVarietyFilter = {}, enabled = true) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: [...CROP_VARIETIES_KEY, filter],
    queryFn: () => cropsApi.getCropVarieties(filter),
    enabled: ready && enabled,
    staleTime: 60 * 1000,
  })
}

export function useFieldCrops(filter: FieldCropFilter = {}, enabled = true) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: [...FIELD_CROPS_KEY, filter],
    queryFn: () => cropsApi.getFieldCrops(filter),
    enabled: ready && enabled,
    staleTime: 60 * 1000,
  })
}

function useInvalidateCrops() {
  const queryClient = useQueryClient()
  return () => {
    queryClient.invalidateQueries({ queryKey: SEASONS_KEY })
    queryClient.invalidateQueries({ queryKey: CROPS_KEY })
    queryClient.invalidateQueries({ queryKey: CROP_VARIETIES_KEY })
    queryClient.invalidateQueries({ queryKey: FIELD_CROPS_KEY })
    queryClient.invalidateQueries({ queryKey: ['reports'] })
    // lucrările afișează cultura: după închidere/redeschidere, lista lor se reîncarcă
    queryClient.invalidateQueries({ queryKey: ['field-operations'] })
  }
}

export function useCreateSeason() {
  const invalidate = useInvalidateCrops()
  return useMutation({
    mutationFn: (payload: SeasonPayload) => cropsApi.createSeason(payload),
    onSuccess: invalidate,
  })
}

export function useUpdateSeason() {
  const invalidate = useInvalidateCrops()
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: SeasonPayload }) =>
      cropsApi.updateSeason(id, payload),
    onSuccess: invalidate,
  })
}

export function useDeleteSeason() {
  const invalidate = useInvalidateCrops()
  return useMutation({
    mutationFn: (id: number) => cropsApi.deleteSeason(id),
    onSuccess: invalidate,
  })
}

export function useCreateCrop() {
  const invalidate = useInvalidateCrops()
  return useMutation({
    mutationFn: (payload: CropPayload) => cropsApi.createCrop(payload),
    onSuccess: invalidate,
  })
}

export function useUpdateCrop() {
  const invalidate = useInvalidateCrops()
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: CropPayload }) =>
      cropsApi.updateCrop(id, payload),
    onSuccess: invalidate,
  })
}

export function useDeleteCrop() {
  const invalidate = useInvalidateCrops()
  return useMutation({ mutationFn: (id: number) => cropsApi.deleteCrop(id), onSuccess: invalidate })
}

export function useCreateCropVariety() {
  const invalidate = useInvalidateCrops()
  return useMutation({
    mutationFn: (payload: CropVarietyPayload) => cropsApi.createCropVariety(payload),
    onSuccess: invalidate,
  })
}

export function useUpdateCropVariety() {
  const invalidate = useInvalidateCrops()
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: CropVarietyPayload }) =>
      cropsApi.updateCropVariety(id, payload),
    onSuccess: invalidate,
  })
}

export function useDeleteCropVariety() {
  const invalidate = useInvalidateCrops()
  return useMutation({
    mutationFn: (id: number) => cropsApi.deleteCropVariety(id),
    onSuccess: invalidate,
  })
}

export function useCreateFieldCrop() {
  const invalidate = useInvalidateCrops()
  return useMutation({
    mutationFn: (payload: FieldCropPayload) => cropsApi.createFieldCrop(payload),
    onSuccess: invalidate,
  })
}

/** Lucrările neanulate ale unei culturi pe teren; mereu proaspete, pentru că decid ce se poate salva. */
export function useFieldCropWorks(id: number | null) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: [...FIELD_CROPS_KEY, 'works', id],
    queryFn: () => cropsApi.getFieldCropWorks(id!),
    enabled: ready && id != null,
    staleTime: 0,
  })
}

export function useUpdateFieldCrop() {
  const invalidate = useInvalidateCrops()
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: FieldCropPayload }) =>
      cropsApi.updateFieldCrop(id, payload),
    onSuccess: invalidate,
  })
}

export function useDeleteFieldCrop() {
  const invalidate = useInvalidateCrops()
  return useMutation({
    mutationFn: (id: number) => cropsApi.deleteFieldCrop(id),
    onSuccess: invalidate,
  })
}

export function useCloseFieldCrop() {
  const invalidate = useInvalidateCrops()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: FieldCropClosePayload }) =>
      cropsApi.closeFieldCrop(id, payload),
    onSuccess: () => {
      invalidate()
      // o cultură compromisă își scoate recolta din stoc
      queryClient.invalidateQueries({ queryKey: ['stock-movements'] })
      queryClient.invalidateQueries({ queryKey: ['resources'] })
      // lucrările planificate pot fi anulate odată cu închiderea
      queryClient.invalidateQueries({ queryKey: ['field-operations'] })
    },
  })
}

export function useReopenFieldCrop() {
  const invalidate = useInvalidateCrops()
  return useMutation({
    mutationFn: (id: number) => cropsApi.reopenFieldCrop(id),
    onSuccess: invalidate,
  })
}

export function useRecordHarvest() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => cropsApi.recordHarvest(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: FIELD_CROPS_KEY })
      queryClient.invalidateQueries({ queryKey: CROPS_KEY })
      queryClient.invalidateQueries({ queryKey: ['stock-movements'] })
      queryClient.invalidateQueries({ queryKey: ['resources'] })
      queryClient.invalidateQueries({ queryKey: ['reports'] })
    },
  })
}

/** Producția unei lucrări de recoltat; null dacă lucrarea nu aduce recolta. */
export function useWorkHarvest(operationId: number | null) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: [...FIELD_CROPS_KEY, 'work-harvest', operationId],
    queryFn: () => cropsApi.getWorkHarvest(operationId!),
    enabled: ready && operationId != null,
  })
}

export function useRecordWorkHarvest() {
  const invalidate = useInvalidateCrops()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { operationId: number; quantity: number; toStock: boolean }) =>
      cropsApi.recordWorkHarvest(input.operationId, input.quantity, input.toStock),
    onSuccess: () => {
      invalidate()
      queryClient.invalidateQueries({ queryKey: ['stock-movements'] })
      queryClient.invalidateQueries({ queryKey: ['resources'] })
    },
  })
}

/** Avertismentul de rotație la atribuirea culturii; fără teren, sezon sau cultură nu se cere nimic. */
export function useRotationCheck(
  fieldId: string,
  seasonId: number,
  cropId: number,
  excludeId?: number
) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: [...FIELD_CROPS_KEY, 'rotation', fieldId, seasonId, cropId, excludeId ?? null],
    queryFn: () =>
      cropsApi.checkRotation({
        field_id: fieldId,
        season_id: seasonId,
        crop_id: cropId,
        ...(excludeId ? { exclude_id: excludeId } : {}),
      }),
    enabled: ready && Boolean(fieldId && seasonId && cropId),
  })
}
