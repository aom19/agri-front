// Denumirile în română ale entităților și acțiunilor din jurnalul de audit (T108), folosite de
// pagina jurnalului și de „Activitate recentă” din tabloul de bord. Cheile sunt cele scrise de API;
// la sfârșit sunt cele care apar doar în intrări vechi.

type EntityLabel = { one: string; many: string }

export const auditEntityLabels: Record<string, EntityLabel> = {
  field_operation: { one: 'lucrare', many: 'Lucrări' },
  refuel: { one: 'alimentare', many: 'Alimentări' },
  stock: { one: 'stoc', many: 'Stocuri' },
  resource: { one: 'resursă', many: 'Resurse' },
  field: { one: 'teren', many: 'Terenuri' },
  crop: { one: 'cultură', many: 'Culturi' },
  field_crop: { one: 'cultură pe teren', many: 'Culturi pe teren' },
  season: { one: 'sezon', many: 'Sezoane' },
  machine: { one: 'mașină', many: 'Mașini' },
  implement: { one: 'echipament', many: 'Echipamente' },
  operation_template: { one: 'template de lucrare', many: 'Template-uri de lucrări' },
  operation_package: { one: 'pachet de lucrări', many: 'Pachete de lucrări' },
  operator: { one: 'operator', many: 'Operatori' },
  user: { one: 'utilizator', many: 'Utilizatori' },
  role: { one: 'rol', many: 'Roluri' },
  settings: { one: 'setări fermă', many: 'Setări fermă' },
  resource_type: { one: 'tip de resursă', many: 'Tipuri de resurse' },
  operation_type: { one: 'tip de operațiune', many: 'Tipuri de operațiuni' },
  assignment: { one: 'alocare', many: 'Alocări' },
}

/** Entități care nu se mai scriu în jurnal: au denumire, dar nu apar în filtru. */
const legacyEntities = new Set(['resource_type', 'operation_type', 'assignment'])

export const auditEntityOptions = Object.entries(auditEntityLabels)
  .filter(([value]) => !legacyEntities.has(value))
  .map(([value, label]) => ({ value, label: label.many }))

export const auditActionLabels: Record<string, string> = {
  create: 'Creare',
  update: 'Actualizare',
  delete: 'Ștergere',
  import: 'Import',
  activate: 'Activare',
  deactivate: 'Dezactivare',
  enable: 'Activare cont',
  disable: 'Dezactivare cont',
  set_password: 'Setare parolă',
  start: 'Pornire',
  complete: 'Finalizare',
  reschedule: 'Replanificare',
  overdue: 'Depășire timp estimat',
  stop_for_today: 'Oprire pentru azi',
  session_added: 'Adăugare zi de lucru',
  session_reviewed: 'Verificare ore',
  session_auto_closed: 'Închidere automată a zilei',
  movement: 'Mișcare de stoc',
  reverse: 'Anulare mișcare',
  cancel: 'Anulare',
  correct: 'Corectare',
  close: 'Închidere',
  reopen: 'Redeschidere',
  harvest: 'Recoltă în stoc',
  status_change: 'Schimbare status',
  checklist: 'Actualizare checklist',
}

export const auditStatusLabels: Record<string, string> = {
  active: 'Activ',
  inactive: 'Inactiv',
  maintenance: 'Mentenanță',
  planned: 'Planificat',
  in_progress: 'În lucru',
  completed: 'Finalizat',
  cancelled: 'Anulat',
  canceled: 'Anulat',
  open: 'Deschisă',
  closed: 'Închisă',
  compromised: 'Compromisă',
}

/** „cultură pe teren” → „Cultură pe teren”, pentru eticheta unei intrări. */
export function auditEntityTitle(entityType: string): string {
  const label = auditEntityLabels[entityType]?.one ?? entityType
  return label.charAt(0).toUpperCase() + label.slice(1)
}
