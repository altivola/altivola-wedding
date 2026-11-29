// Route components for the guest photobooth and album. The router lazy loads them by name.
import { useParams } from '@tanstack/react-router'
import type { ReactElement } from 'react'
import { LanguageContext, useLanguage } from '@/lib/language'
import { AlbumPage } from './album'
import { BoothFlow } from './flow'
import { demoData, type GuestData, LoadingScreen, PrimaryButton, StatusScreen, useGuestData } from './shared'

export function BoothDemoPage(): ReactElement {
  return <BoothFlow data={demoData} />
}

export function BoothPublicPage(): ReactElement {
  return <WithInvitation>{(data) => <BoothFlow data={data} />}</WithInvitation>
}

export function AlbumPublicPage(): ReactElement {
  return <WithInvitation>{(data) => <AlbumPage data={data} />}</WithInvitation>
}

/** Loads the live invitation for the slug in the URL and shows friendly states while it does. */
export function WithInvitation({ children }: { children: (data: GuestData) => ReactElement }): ReactElement {
  const { say, setLanguage } = useLanguage()
  const { slug } = useParams({ strict: false })
  const view = useGuestData(slug)
  if (!slug) return <NotFound />
  if (view.isPending) return <LoadingScreen />
  if (view.isError) {
    const status = (view.error as { status?: number } | null)?.status
    if (status === 404) return <NotFound />
    return (
      <StatusScreen
        title={say('Halaman belum bisa dibuka', 'Could not open this page')}
        text={say('Periksa koneksi internet, lalu coba lagi.', 'Check your internet connection and try again.')}
        action={
          <PrimaryButton className="mt-3 max-w-[240px]" onClick={() => void view.refetch()}>
            {say('Coba lagi', 'Try again')}
          </PrimaryButton>
        }
      />
    )
  }
  return (
    <LanguageContext.Provider value={{ language: view.data.doc.lang, setLanguage }}>
      <div lang={view.data.doc.lang}>{children(view.data)}</div>
    </LanguageContext.Provider>
  )
}

function NotFound() {
  const { say } = useLanguage()
  return (
    <StatusScreen
      title={say('Undangan tidak ditemukan', 'Invitation not found')}
      text={say(
        'Periksa link dari mempelai. Undangannya mungkin belum terbit.',
        'Check the link from the couple. The invitation may not be published yet.',
      )}
    />
  )
}
