import { Head, Link } from '@inertiajs/react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { IconExternalLink, IconPhoneCall } from '@tabler/icons-react'
import AppLayout from '~/layouts/AppLayout'
import StyledButton from '~/components/StyledButton'
import LanguagePicker, { IndiaLabel, useIndiaLanguage } from '~/components/india/LanguagePicker'
import { useNotifications } from '~/context/NotificationContext'
import api from '~/lib/api'
import type { FirstAidManualStatus } from '../../types/first_aid'

const MANUALS_KEY = ['first-aid-manuals']

/**
 * First Aid Manuals (NOMAD India).
 *
 * The manuals are copyrighted, so they are not shipped with the app. Each one
 * is fetched from its publisher onto this device when the user asks for it,
 * then opened from local storage with no internet needed.
 */
export default function FirstAid(props: { manuals: FirstAidManualStatus[] }) {
  const { lang, setLang, language } = useIndiaLanguage()
  const { addNotification } = useNotifications()
  const queryClient = useQueryClient()

  const { data: manuals = props.manuals } = useQuery({
    queryKey: MANUALS_KEY,
    queryFn: async () => (await api.listFirstAidManuals()) ?? props.manuals,
    initialData: props.manuals,
    // Poll only while something is downloading.
    refetchInterval: (query) =>
      query.state.data?.some((m) => m.state === 'downloading') ? 1500 : false,
  })

  const refresh = () => queryClient.invalidateQueries({ queryKey: MANUALS_KEY })

  // The API helpers return undefined when a request fails, so say so: without
  // this a failed click would look like nothing happened.
  const download = async (id: string) => {
    const result = await api.downloadFirstAidManual(id)
    if (!result) {
      addNotification({
        type: 'error',
        message: 'Could not start the download. Check that this device is online and try again.',
      })
    }
    refresh()
  }

  const remove = async (id: string) => {
    const result = await api.removeFirstAidManual(id)
    if (!result) {
      addNotification({ type: 'error', message: 'Could not remove this manual. Try again.' })
    }
    refresh()
  }

  return (
    <AppLayout compact>
      <Head title="First Aid Manuals" />

      <div className="p-4 max-w-3xl mx-auto w-full">
        <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
          <h1 className="text-3xl font-bold text-text-primary">
            <IndiaLabel language={language} labelKey="fa_title" />
          </h1>
          <LanguagePicker lang={lang} onChange={setLang} />
        </div>

        <p className="text-text-secondary mb-6">
          Download a manual once while this device is online. After that it opens from this device
          with no internet. The manuals come straight from their publishers and are available in
          English and Hindi.
        </p>

        <ul className="space-y-4 mb-6">
          {manuals.map((manual) => (
            <li
              key={manual.id}
              className="rounded-lg border border-border-default bg-surface-primary p-4"
            >
              <h2 className="text-lg font-semibold text-text-primary">{manual.title}</h2>
              <p className="text-sm text-text-muted">
                {manual.publisher} · {manual.language} · {formatSize(manual)}
              </p>
              <p className="text-text-secondary mt-2">{manual.description}</p>

              {manual.state === 'downloading' && (
                <div className="mt-3" role="status">
                  <div className="h-2 rounded bg-surface-secondary overflow-hidden">
                    <div
                      className="h-full bg-desert-green transition-all"
                      style={{ width: `${manual.percent ?? 0}%` }}
                    />
                  </div>
                  <p className="text-sm text-text-muted mt-1">
                    Downloading… {manual.percent ?? 0}%
                  </p>
                </div>
              )}

              {manual.state === 'error' && manual.error && (
                <p className="mt-3 text-sm text-desert-red" role="alert">
                  {manual.error}
                </p>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-2">
                {manual.state === 'installed' ? (
                  <>
                    <a
                      href={`/first-aid/manuals/${manual.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <StyledButton variant="primary" icon="IconBook">
                        <IndiaLabel language={language} labelKey="open" />
                      </StyledButton>
                    </a>
                    <StyledButton variant="ghost" onClick={() => remove(manual.id)}>
                      Remove
                    </StyledButton>
                  </>
                ) : (
                  <StyledButton
                    variant="primary"
                    icon="IconDownload"
                    loading={manual.state === 'downloading'}
                    onClick={() => download(manual.id)}
                  >
                    <IndiaLabel language={language} labelKey="download" />
                  </StyledButton>
                )}
                <a
                  href={manual.sourcePage}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-sm text-desert-green hover:underline"
                >
                  Publisher's page <IconExternalLink size={14} />
                </a>
              </div>
            </li>
          ))}
        </ul>

        <Link
          href="/emergency"
          className="flex items-center gap-3 rounded-lg border border-border-default p-4 mb-6 text-desert-red hover:bg-surface-secondary"
        >
          <IconPhoneCall size={28} />
          <span className="text-lg font-semibold">
            <IndiaLabel language={language} labelKey="title" />
          </span>
        </Link>

        <p className="text-xs text-text-muted">
          This is health information, not medical advice. In an emergency call 112. These manuals
          belong to their publishers; NOMAD India only downloads a copy for your own use on this
          device.
        </p>
      </div>
    </AppLayout>
  )
}

function formatSize(manual: FirstAidManualStatus): string {
  const bytes = manual.installedBytes
  const mb = bytes !== null ? bytes / (1024 * 1024) : manual.sizeMb
  return `${mb.toFixed(1)} MB`
}
