import { describe, expect, it } from 'vitest'
import type { AuditEntry } from '../../../../api/audit.types'
import { auditChanges, auditEntryName, type AuditLookups } from '../auditChanges'

const lookups: AuditLookups = {
  resources: new Map([
    [1, { name: 'Motorină', unit: 'L' }],
    [18, { name: 'Grâu recoltă', unit: 't' }],
    [5, { name: 'Apă', unit: 'm3' }],
  ]),
  roles: new Map([[4, 'Manager']]),
  packages: new Map([[7, 'Floarea-soarelui: desicare și recoltat']]),
  cropUnits: new Map([['Grâu', 't']]),
}

const entry = (entity_type: string, changes: AuditEntry['changes'], rest = {}): AuditEntry => ({
  id: 1,
  entity_type,
  entity_id: '1',
  action: 'create',
  actor_id: 1,
  changes,
  created_at: '2026-12-10T17:00:00Z',
  ...rest,
})

/** Lista afișată, ca text: „câmp: valoare”. */
const lines = (item: AuditEntry) =>
  auditChanges(item, lookups).map((change) => `${change.label}: ${change.value}`)

/** Ora locală a testului, ca rezultatul să nu depindă de fusul orar. */
const local = (hour: number) => new Date(2026, 11, 10, hour, 30).toISOString()

// T108: modificările se citesc în română, cu unități și dată locală, pentru toate entitățile.
describe('auditChanges', () => {
  it('alimentarea: mașina cu nume, litrii și data locală, fără id-uri și câmpuri goale', () => {
    const item = entry('refuel', {
      liters: 120.5,
      machine: 'TR-NEWHOLLAND-T7270-07',
      hour_meter: null,
      machine_id: 7,
      refueled_at: local(19),
      resource_id: 1,
    })
    expect(lines(item)).toEqual([
      'Mașină: TR-NEWHOLLAND-T7270-07',
      'Resursă: Motorină',
      'Cantitate: 120,5 L',
      'Alimentat la: 10.12.2026, 19:30',
    ])
  })

  it('statusul: vechi → nou, sau o singură valoare când nu s-a schimbat', () => {
    expect(
      lines(entry('field_operation', { status: 'in_progress', old_status: 'planned' }))
    ).toEqual(['Status: Planificat → În lucru'])
    expect(lines(entry('field_operation', { status: 'planned', old_status: 'planned' }))).toEqual([
      'Status: Planificat',
    ])
    // status gol în cerere: lucrarea l-a păstrat pe cel vechi
    expect(lines(entry('field_operation', { status: '', old_status: 'planned' }))).toEqual([
      'Status: Planificat',
    ])
    expect(lines(entry('operator', { status: 'active', old_status: '' }))).toEqual([
      'Status: Activ',
    ])
  })

  it('finalizarea și replanificarea lucrării', () => {
    expect(
      lines(
        entry('field_operation', {
          status: 'completed',
          old_status: 'in_progress',
          movements: 2,
          fuel_used_l: 80,
          machine_hours: 6.5,
          area_completed_ha: 12.25,
        })
      )
    ).toEqual([
      'Status: În lucru → Finalizat',
      'Suprafață lucrată: 12,25 ha',
      'Combustibil: 80 L',
      'Ore mașină: 6,5 h',
      'Mișcări de stoc: 2',
    ])
    expect(
      lines(
        entry('field_operation', {
          planned_start_at: local(9),
          old_planned_start_at: local(7),
          planned_end_at: null,
          old_planned_end_at: local(12),
        })
      )
    ).toEqual([
      'Început planificat: 10.12.2026, 07:30 → 10.12.2026, 09:30',
      'Sfârșit planificat: 10.12.2026, 12:30 → -',
    ])
  })

  it('stocul: unitatea resursei la cantități și la prețuri', () => {
    const item = entry('stock', {
      notes: '',
      reason: 'purchase',
      movement_type: 'in',
      quantity_delta: 100,
      resulting_quantity: 330.8,
      average_price: 11.828,
      document_unit_price: 12,
    })
    expect(lines(item)).toEqual([
      'Tip mișcare: Intrare',
      'Motiv: Achiziție',
      'Cantitate: +100 L',
      'Stoc după mișcare: 330,8 L',
      'Preț pe document: 12,00 lei/L',
      'Preț mediu: 11,83 lei/L',
    ])
    // resursa nu mai e în listă: valorile rămân, fără unitate
    expect(lines({ ...item, entity_id: '99' })).toContain('Cantitate: +100')
  })

  it('recolta, culturile și sezoanele: ziua nu se mută cu fusul orar', () => {
    expect(
      lines(
        entry('field_crop', { crop: 'Grâu', field: 'Arini', resource_id: 18, quantity_delta: 10 })
      )
    ).toEqual(['Cultură: Grâu', 'Teren: Arini', 'Resursă: Grâu recoltă', 'Cantitate: +10 t'])
    expect(
      lines(entry('field_crop', { status: 'closed', closed_at: '2026-12-01T00:00:00Z' }))
    ).toEqual(['Status: Închisă', 'Închisă la: 01.12.2026'])
    expect(lines(entry('field_crop', { crop: 'Grâu', production_total: 61.5 }))).toEqual([
      'Cultură: Grâu',
      'Producție: 61,5 t',
    ])
    expect(
      lines(entry('season', { name: 'Sezon 2027', start_date: '2027-07-15', end_date: null }))
    ).toEqual(['Nume: Sezon 2027', 'Început: 15.07.2027'])
  })

  it('id-urile devin nume: rolul și pachetul', () => {
    expect(lines(entry('user', { role_id: 4, email_confirmed: true }))).toEqual([
      'Rol: Manager',
      'E-mail confirmat: Da',
    ])
    expect(lines(entry('field_operation', { status: 'planned', package_id: 7 }))).toEqual([
      'Status: Planificat',
      'Pachet: Floarea-soarelui: desicare și recoltat',
    ])
    expect(lines(entry('user', { role_id: 9 }))).toEqual(['Rol: #9'])
  })

  it('resursele, echipamentele și template-urile: valorile din liste, traduse', () => {
    expect(
      lines(entry('resource', { name: 'Apă', category: 'water', unit: 'm3', minimum_quantity: 2 }))
    ).toEqual(['Nume: Apă', 'Categorie: Apă', 'Unitate: m³', 'Stoc minim: 2 m³'])
    expect(lines(entry('implement', { type: 'seeder' }))).toEqual(['Tip: Semănătoare'])
    expect(lines(entry('operation_template', { operation_type: 'mowing' }))).toEqual([
      'Tip lucrare: Cosit',
    ])
  })

  it('la un rol arată ce date vede și permisiunile schimbate, pe înțeles', () => {
    expect(
      lines(
        entry('role', {
          name: 'Contabil',
          old_name: 'Contabil',
          old_data_scope: 'own',
          data_scope: 'all',
          added_permissions: ['reports:read', 'machines:write'],
          removed_permissions: ['drone:read'],
        })
      )
    ).toEqual([
      'Nume: Contabil',
      'Ce date vede: Doar ale lui → Toate',
      'Permisiuni adăugate: Rapoarte (citire), Mașini (scriere)',
      'Permisiuni scoase: drone:read',
    ])
  })

  it('depășirea timpului, fără modificări și câmpuri necunoscute', () => {
    expect(lines(entry('field_operation', { exceeded_by_minutes: 95 }))).toEqual([
      'Depășire: 1 h 35 min',
    ])
    expect(lines(entry('field', null))).toEqual([])
    expect(lines(entry('field', { altceva: 3, name: 'Arini' }))).toEqual([
      'Nume: Arini',
      'altceva: 3',
    ])
  })
})

describe('auditEntryName', () => {
  it('ia numele din API, apoi din modificări, apoi id-ul', () => {
    expect(auditEntryName(entry('field', null, { entity_name: 'Arini' }))).toBe('Arini')
    expect(auditEntryName(entry('refuel', { machine: 'TR-07' }))).toBe('TR-07')
    expect(auditEntryName(entry('field_crop', { crop: 'Grâu', field: 'Arini' }))).toBe(
      'Grâu - Arini'
    )
    expect(auditEntryName(entry('settings', { farm_name: 'X' }))).toBe('Setările fermei')
    expect(auditEntryName(entry('field', { count: 3 }, { action: 'import' }))).toBe(
      'Import din fișier'
    )
    expect(auditEntryName(entry('crop', null, { entity_id: '12' }))).toBe('#12')
  })
})
