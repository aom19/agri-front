import type { Dayjs } from 'dayjs'
import type { FieldCrop } from '../../api/crops.api'
import type { OperationTemplate } from '../../api/operation.api'
import type {
  OperationPackage,
  OperationPackagePayload,
  OperationPackageStep,
} from '../../api/operationPackage.api'

/** Limitele din API: cel mult 12 lucrări, ziua de început cel târziu după 365 de zile. */
export const MAX_PACKAGE_STEPS = 12
export const MAX_PACKAGE_DAY = 366

/** În aplicație zilele se numără de la 1 („ziua 1” = ziua primei lucrări); API-ul ține decalajul. */
export const dayLabel = (offsetDays: number) => `ziua ${offsetDays + 1}`

/** Data de început a fiecărei lucrări: începutul pachetului plus decalajul ei, la aceeași oră. */
export const stepStarts = (start: Dayjs, pkg: Pick<OperationPackage, 'steps'>) =>
  pkg.steps.map((step) => start.add(step.offset_days, 'day'))

/**
 * Lucrările din pachet care sunt pentru altă cultură decât cea de pe teren (T107). Cele fără
 * cultură (discuit, fertilizat) se potrivesc oriunde.
 */
export const stepsForOtherCrop = (pkg: Pick<OperationPackage, 'steps'>, fieldCropId: number) =>
  pkg.steps.filter((step) => step.crop_id != null && step.crop_id !== fieldCropId)

/**
 * Lucrările pachetului, potrivite hibridului de pe teren (T150): un template scris pentru alt hibrid
 * e înlocuit cu cel de același tip al hibridului terenului. `missing` = nu există un înlocuitor.
 */
export function stepsForFieldVariety(
  steps: OperationPackageStep[],
  fieldCrop: Pick<FieldCrop, 'crop_id' | 'variety_id'> | undefined,
  templates: OperationTemplate[]
): { step: OperationPackageStep; replaced: boolean; missing: boolean }[] {
  return steps.map((step) => {
    const fits =
      !step.crop_variety_id ||
      !fieldCrop?.variety_id ||
      step.crop_id !== fieldCrop.crop_id ||
      step.crop_variety_id === fieldCrop.variety_id
    if (fits) return { step, replaced: false, missing: false }
    const own = templates.find(
      (template) =>
        template.operation_type === step.operation_type &&
        template.crop_variety_id === fieldCrop.variety_id
    )
    if (!own) return { step, replaced: false, missing: true }
    return {
      step: { ...step, template_id: own.id, template_name: own.name },
      replaced: true,
      missing: false,
    }
  })
}

export type PackageStepForm = { key: number; templateId: string; day: string }

export type PackageForm = { name: string; description: string; steps: PackageStepForm[] }

export type PackageFormErrors = { name?: string; steps?: string; stepErrors: string[] }

let nextStepKey = 0
export const newStepKey = () => ++nextStepKey

export function packageToForm(pkg: OperationPackage | null): PackageForm {
  if (!pkg)
    return { name: '', description: '', steps: [{ key: newStepKey(), templateId: '', day: '1' }] }
  return {
    name: pkg.name,
    description: pkg.description,
    steps: pkg.steps.map((step) => ({
      key: newStepKey(),
      // un template șters nu mai poate fi ales: trebuie înlocuit
      templateId: step.template_deleted ? '' : String(step.template_id),
      day: String(step.offset_days + 1),
    })),
  }
}

const parseDay = (value: string) => {
  const day = Number(value)
  return value.trim() !== '' && Number.isInteger(day) && day >= 1 && day <= MAX_PACKAGE_DAY
    ? day
    : null
}

/** Aceleași reguli ca în API, cu mesajele pe rândul lucrării. */
export function validatePackageForm(form: PackageForm): PackageFormErrors {
  const errors: PackageFormErrors = { stepErrors: [] }
  if (!form.name.trim()) errors.name = 'Numele e obligatoriu.'
  if (form.steps.length === 0) errors.steps = 'Adaugă cel puțin o lucrare.'
  let previous = 1
  form.steps.forEach((step, index) => {
    const day = parseDay(step.day)
    if (!step.templateId) errors.stepErrors[index] = 'Alege template-ul.'
    else if (day == null) errors.stepErrors[index] = `Ziua e între 1 și ${MAX_PACKAGE_DAY}.`
    else if (day < previous) errors.stepErrors[index] = `Începe înaintea lucrării de dinainte.`
    if (day != null) previous = Math.max(previous, day)
  })
  return errors
}

export const hasPackageErrors = (errors: PackageFormErrors) =>
  Boolean(errors.name || errors.steps || errors.stepErrors.some(Boolean))

export const packageFormToPayload = (form: PackageForm): OperationPackagePayload => ({
  name: form.name.trim(),
  description: form.description.trim(),
  steps: form.steps.map((step) => ({
    template_id: Number(step.templateId),
    offset_days: Number(step.day) - 1,
  })),
})
