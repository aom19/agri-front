import type { FieldOperation, SupportCrewRole } from '../../api/fieldOperation.api'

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
