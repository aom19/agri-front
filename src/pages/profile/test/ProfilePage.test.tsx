import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError, type AxiosResponse } from 'axios'
import { profileApi } from '../../../api/profile.api'
import { useNotificationStore } from '../../../store/notification.store'
import { renderWithProviders, setAuth } from '../../../test/utils'
import { ProfilePage } from '../ProfilePage'

vi.mock('../../../api/profile.api')

// T141: o poză refuzată nu mai rămâne afișată ca și cum s-ar fi salvat.
describe('ProfilePage – poza de profil', () => {
  const show = vi.fn()
  const photo = () => new File(['x'], 'IMG_1.JPG', { type: 'image/jpeg' })
  const avatar = () => screen.getByRole('img', { name: 'Ana Pop' })

  beforeEach(() => {
    vi.clearAllMocks()
    setAuth()
    useNotificationStore.setState({ show })
    URL.createObjectURL = vi.fn(() => 'blob:noua')
    URL.revokeObjectURL = vi.fn()
    vi.mocked(profileApi.get).mockResolvedValue({
      data: {
        email: 'ana@x.ro',
        role: 'admin',
        first_name: 'Ana',
        last_name: 'Pop',
        profile_photo: '/uploads/avatars/veche.png',
      },
    } as never)
  })

  const upload = async () => {
    const { container } = renderWithProviders(<ProfilePage />)
    await waitFor(() => expect(avatar()).toHaveAttribute('src', '/uploads/avatars/veche.png'))
    const input = container.querySelector<HTMLInputElement>('input[type=file]')!
    await userEvent.upload(input, photo())
    return input
  }

  it('la refuz arată mesajul serverului și revine poza veche', async () => {
    let refuse: (error: unknown) => void = () => {}
    vi.mocked(profileApi.uploadPhoto).mockReturnValue(
      new Promise((_, reject) => (refuse = reject)) as never
    )
    const input = await upload()
    expect(avatar()).toHaveAttribute('src', 'blob:noua')

    refuse(
      new AxiosError('Request failed', '400', undefined, null, {
        status: 400,
        data: { error: 'poza nu poate fi folosită: fișierul nu este o imagine' },
      } as AxiosResponse)
    )
    await waitFor(() =>
      expect(show).toHaveBeenCalledWith(
        'poza nu poate fi folosită: fișierul nu este o imagine',
        'error'
      )
    )
    expect(avatar()).toHaveAttribute('src', '/uploads/avatars/veche.png')
    expect(input.value).toBe('')
  })

  it('la reușită confirmă schimbarea', async () => {
    vi.mocked(profileApi.uploadPhoto).mockResolvedValue({
      data: { profile_photo: '/uploads/avatars/noua.jpg' },
    } as never)
    await upload()
    await waitFor(() =>
      expect(show).toHaveBeenCalledWith('Poza de profil a fost schimbată.', 'success')
    )
  })
})
