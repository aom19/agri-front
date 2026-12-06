import { describe, expect, it } from 'vitest'
import { operatorFormSchema, operatorStatusOptions } from '../operator.schema'

const valid = {
  first_name: 'Ion',
  last_name: '',
  phone: '+40 700 000 000',
  email: 'ion@x.ro',
  notes: '',
  work_hours_per_day: '',
  hourly_rate: '',
  password: '',
}

describe('operator.schema', () => {
  it('acceptă un operator valid, cu telefon și email opționale', () => {
    expect(operatorFormSchema.safeParse(valid).success).toBe(true)
    expect(operatorFormSchema.safeParse({ ...valid, phone: '', email: '' }).success).toBe(true)
  })

  it('respinge prenumele lipsă, telefonul și emailul invalide', () => {
    const result = operatorFormSchema.safeParse({
      ...valid,
      first_name: ' ',
      phone: 'abc',
      email: 'nu',
    })
    expect(result.success).toBe(false)
    expect(result.error!.issues.map((i) => i.path[0])).toEqual(['first_name', 'phone', 'email'])
  })

  it('programul pe zi e opțional, între 0,5 și 16 ore (T60)', () => {
    expect(operatorFormSchema.safeParse({ ...valid, work_hours_per_day: '10' }).success).toBe(true)
    expect(operatorFormSchema.safeParse({ ...valid, work_hours_per_day: '7,5' }).success).toBe(true)
    expect(operatorFormSchema.safeParse({ ...valid, work_hours_per_day: '20' }).success).toBe(false)
    expect(operatorFormSchema.safeParse({ ...valid, work_hours_per_day: 'opt' }).success).toBe(
      false
    )
  })

  it('parola provizorie e opțională, de cel puțin 8 caractere, și cere telefon (T68)', () => {
    expect(operatorFormSchema.safeParse({ ...valid, password: 'Kmrt-4826' }).success).toBe(true)
    const short = operatorFormSchema.safeParse({ ...valid, password: 'scurt' })
    expect(short.error?.issues.map((i) => i.path[0])).toEqual(['password'])
    const noPhone = operatorFormSchema.safeParse({
      ...valid,
      phone: '',
      email: '',
      password: 'Kmrt-4826',
    })
    expect(noPhone.error?.issues.map((i) => i.message)).toEqual([
      'Operatorul intră cu telefonul: completează întâi telefonul.',
    ])
  })

  it('are statusurile activ și inactiv', () => {
    expect(operatorStatusOptions.map((o) => o.value)).toEqual(['active', 'inactive'])
  })
})
