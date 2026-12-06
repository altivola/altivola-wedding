import { useQuery, useQueryClient } from '@tanstack/react-query'
import { cn } from 'cn'
import { useState } from 'react'
import { useLanguage } from '@/lib/language'
import { client, errorMessage, orpc } from '@/lib/orpc'
import { toast } from '@/lib/toast'
import { EmptyState } from '@/studio/empty-state'
import { useStudio } from './context'
import { Gate } from './gate'
import { Icon } from './icons'

function WishList() {
  const { invitation } = useStudio()
  const { language, say } = useLanguage()
  const queryClient = useQueryClient()
  const wishes = useQuery(orpc.invitations.wishes.queryOptions({ input: { id: invitation.id } }))
  const [search, setSearch] = useState('')
  const list = (wishes.data ?? []).filter((wish) =>
    `${wish.name} ${wish.message}`.toLowerCase().includes(search.trim().toLowerCase()),
  )
  const toggle = async (wishId: string, hidden: boolean) => {
    try {
      await client.invitations.hideWish({ id: invitation.id, wishId, hidden })
      await queryClient.invalidateQueries({ queryKey: orpc.invitations.wishes.key({ input: { id: invitation.id } }) })
    } catch (error) {
      toast(errorMessage(error, say('Ada yang salah. Coba lagi.', 'Something went wrong. Try again.')))
    }
  }
  const hidden = (wishes.data ?? []).filter((wish) => wish.hidden).length
  return (
    <>
      <div className="st-stats">
        <div className="st-stat">
          <b>{wishes.data?.length ?? 0}</b>
          <span>{say('ucapan', 'wishes')}</span>
        </div>
        <div className="st-stat">
          <b>{hidden}</b>
          <span>{say('disembunyikan', 'hidden')}</span>
        </div>
      </div>
      <div className="st-card">
        <div className="st-row is-between">
          <h2>{say('Ucapan dan doa', 'Wishes and prayers')}</h2>
          <label className="st-search" style={{ maxWidth: 320 }}>
            <Icon name="search" size={16} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={say('Cari ucapan', 'Search wishes')}
            />
          </label>
        </div>
        <p className="st-muted">
          {say(
            'Sembunyikan ucapan yang tidak ingin tampil di undangan. Kamu tetap bisa membacanya di sini.',
            'Hide wishes you do not want shown on the invitation. You can still read them here.',
          )}
        </p>
        <div className="st-list" style={{ marginTop: 10 }}>
          {wishes.isSuccess && list.length === 0 && (
            <EmptyState art="bride">{say('Belum ada ucapan.', 'No wishes yet.')}</EmptyState>
          )}
          {list.map((wish) => (
            <div
              key={wish.id}
              className={cn('st-list-row', wish.hidden && 'is-muted')}
              style={{ opacity: wish.hidden ? 0.55 : 1 }}
            >
              <div className="st-list-main">
                <strong>{wish.name}</strong>
                <span style={{ color: 'var(--hb-ink)', fontSize: 14 }}>{wish.message}</span>
                <span>
                  {new Date(wish.createdAt).toLocaleString(language === 'en' ? 'en-GB' : 'id-ID', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </span>
              </div>
              <button type="button" className="st-button is-small" onClick={() => toggle(wish.id, !wish.hidden)}>
                <Icon name={wish.hidden ? 'eye' : 'eyeOff'} size={15} />{' '}
                {wish.hidden ? say('Tampilkan', 'Show') : say('Sembunyikan', 'Hide')}
              </button>
            </div>
          ))}
        </div>
      </div>
    </>
  )
}

export function WishesPage() {
  const { say } = useLanguage()
  return (
    <div className="st-page">
      <Gate what={say('ucapan', 'wishes')}>
        <WishList />
      </Gate>
    </div>
  )
}
