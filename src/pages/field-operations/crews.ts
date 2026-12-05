import type { FieldOperation, SupportCrewRole } from '../../api/fieldOperation.api'
import type { OperationTemplate } from '../../api/operation.api'
import { newSupportCrew, type SupportCrewFormState } from './formState'

export type CrewRole = 'main' | SupportCrewRole

export const CREW_ROLE_LABELS: Record<CrewRole, string> = {
  main: 'Principal',
  transport: 'Transport',
  supply: 'Aprovizionare',
}

/** Ce face fiecare rol, pentru formular. */
export const CREW_ROLE_HINTS: Record<SupportCrewRole, string> = {
  transport: 'duce recolta sau baloții de pe teren',
  supply: 'aduce sămânța, îngrășământul sau apa pe teren',
}

/** Un echipaj afișat: principalul sau unul de sprijin. */
export type CrewView = {
  key: string
  role: CrewRole
  machineName?: string | null
  machineStatus?: string | null
  implementName?: string | null
  implementStatus?: string | null
  operatorId?: number | null
  operatorName?: string | null
}

/** Toate echipajele lucrării, principalul primul. */
export function operationCrews(operation: FieldOperation): CrewView[] {
  const main: CrewView = {
    key: 'main',
    role: 'main',
    machineName: operation.machine_name,
    machineStatus: operation.machine_status,
    implementName: operation.implement_name,
    implementStatus: operation.implement_status,
    operatorId: operation.operator_id,
    operatorName: operation.operator_name,
  }
  return [
    main,
    ...(operation.support_crews ?? []).map((crew) => ({
      key: `crew-${crew.id}`,
      role: crew.role,
      machineName: crew.machine_name,
      machineStatus: crew.machine_status,
      implementName: crew.implement_name,
      implementStatus: crew.implement_status,
      operatorId: crew.operator_id,
      operatorName: crew.operator_name,
    })),
  ]
}

/** Echipajul operatorului dat în lucrare (null dacă nu e în niciunul). */
export function crewOfOperator(operation: FieldOperation, userId: number | null | undefined) {
  if (userId == null) return null
  return operationCrews(operation).find((crew) => crew.operatorId === userId) ?? null
}

/** „Combină + 2 echipaje” pentru liste: câte echipaje de sprijin are lucrarea. */
export function supportCrewsLabel(operation: FieldOperation) {
  const count = operation.support_crews?.length ?? 0
  if (count === 0) return ''
  return count === 1 ? '+1 echipaj' : `+${count} echipaje`
}

/** Ce propune template-ul pentru un rol de sprijin (T56): tipurile acceptate și câte echipaje. */
export type TemplateCrewRule = {
  role: SupportCrewRole
  machineTypes: string[]
  implementTypes: string[]
  min: number
  max: number
}

/** Regulile template-ului pe rol; mai multe rânduri cu același rol se adună. */
export function templateCrewRules(
  template: OperationTemplate | null | undefined
): Partial<Record<SupportCrewRole, TemplateCrewRule>> {
  const rules: Partial<Record<SupportCrewRole, TemplateCrewRule>> = {}
  for (const crew of template?.support_crews ?? []) {
    const current = rules[crew.role]
    rules[crew.role] = current
      ? {
          ...current,
          machineTypes: [...new Set([...current.machineTypes, ...crew.machine_types])],
          implementTypes: [...new Set([...current.implementTypes, ...crew.implement_types])],
          min: current.min + crew.min_count,
          max: current.max + crew.max_count,
        }
      : {
          role: crew.role,
          machineTypes: crew.machine_types,
          implementTypes: crew.implement_types,
          min: crew.min_count,
          max: crew.max_count,
        }
  }
  return rules
}

/** „1–2” sau „2” sau „până la 1”: câte echipaje de un fel propune template-ul. */
export function crewCountLabel(min: number, max: number) {
  if (min === max) return String(min)
  if (min === 0) return `până la ${max}`
  return `${min}–${max}`
}

/**
 * Echipajele de sprijin după alegerea unui template: cele completate rămân, cele goale se scot și
 * se adaugă rânduri goale până la minimul propus pentru fiecare rol.
 */
export function applyTemplateCrews(
  current: SupportCrewFormState[],
  template: OperationTemplate | null | undefined
): SupportCrewFormState[] {
  const kept = current.filter(
    (crew) => crew.id != null || crew.machine_id || crew.implement_id || crew.operator_id
  )
  const added: SupportCrewFormState[] = []
  for (const rule of Object.values(templateCrewRules(template))) {
    const have = kept.filter((crew) => crew.role === rule.role).length
    for (let i = have; i < rule.min; i += 1) added.push(newSupportCrew(rule.role))
  }
  return [...kept, ...added]
}
