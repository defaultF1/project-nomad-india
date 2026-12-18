import { Head, Link } from '@inertiajs/react'
import { IconFirstAidKit, IconPhoneCall } from '@tabler/icons-react'
import AppLayout from '~/layouts/AppLayout'
import LanguagePicker, { useIndiaLanguage } from '~/components/india/LanguagePicker'
import {
  EMERGENCY_GROUP_ORDER,
  EMERGENCY_NUMBERS_IN,
  EMERGENCY_VERIFIED_ON,
  type EmergencyNumber,
} from '../../constants/emergency_numbers_in'
import { hasTranslation, t } from '../../constants/emergency_i18n'

/**
 * Emergency Numbers (NOMAD India).
 *
 * A static page: the numbers ship inside the app, so it works with no internet
 * and no database. Each row shows the label in the chosen language with the
 * English label underneath, because the translations are not yet reviewed by
 * native speakers. On a phone the number is a tap-to-call link.
 */
export default function Emergency() {
  const { lang, setLang, language } = useIndiaLanguage()
  const dir = language.rtl ? 'rtl' : 'ltr'

  const primary = EMERGENCY_NUMBERS_IN.find((n) => n.labelKey === 'all')

  return (
    <AppLayout compact>
      <Head title="Emergency Numbers" />

      <div className="p-4 max-w-3xl mx-auto w-full">
        <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
          <div dir={dir}>
            <h1 className="text-3xl font-bold text-text-primary">{t(lang, 'title')}</h1>
            <p className="text-text-secondary mt-1">{t(lang, 'tagline')}</p>
          </div>
          <LanguagePicker lang={lang} onChange={setLang} />
        </div>

        {primary && (
          <a
            href={`tel:${primary.dial}`}
            className="flex items-center justify-between gap-4 rounded-lg bg-desert-red text-white p-5 mb-6 hover:bg-desert-red-dark transition-colors"
          >
            <div dir={dir}>
              <p className="text-xl font-semibold">{t(lang, primary.labelKey)}</p>
              {hasTranslation(lang, primary.labelKey) && (
                <p className="text-sm opacity-90" dir="ltr">
                  {primary.label}
                </p>
              )}
              {primary.note && (
                <p className="text-sm opacity-90 mt-1" dir="ltr">
                  {primary.note}
                </p>
              )}
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <IconPhoneCall size={36} />
              <span className="text-5xl font-bold tabular-nums">{primary.number}</span>
            </div>
          </a>
        )}

        {EMERGENCY_GROUP_ORDER.map((group) => {
          const rows = EMERGENCY_NUMBERS_IN.filter((n) => n.group === group && n.labelKey !== 'all')
          if (rows.length === 0) return null
          return (
            <section key={group} className="mb-6">
              <h2
                className="text-sm font-semibold uppercase tracking-wide text-text-muted mb-2"
                dir={dir}
              >
                {t(lang, `g_${group}`)}
              </h2>
              <ul className="rounded-lg border border-border-default divide-y divide-border-subtle bg-surface-primary">
                {rows.map((row) => (
                  <NumberRow key={row.labelKey} row={row} lang={lang} dir={dir} />
                ))}
              </ul>
            </section>
          )
        })}

        <Link
          href="/first-aid"
          className="flex items-center gap-3 rounded-lg border border-border-default p-4 mb-6 text-desert-green hover:bg-surface-secondary"
        >
          <IconFirstAidKit size={28} />
          <span className="text-lg font-semibold" dir={dir}>
            {t(lang, 'fa_title')}
          </span>
        </Link>

        <p className="text-xs text-text-muted">
          Numbers checked against official sources on {EMERGENCY_VERIFIED_ON}. Some services differ
          by state. Translations are machine-written and not yet reviewed by native speakers, so the
          English label is shown alongside. Calling needs a phone network; this page itself works
          offline.
        </p>
      </div>
    </AppLayout>
  )
}

function NumberRow({ row, lang, dir }: { row: EmergencyNumber; lang: string; dir: 'rtl' | 'ltr' }) {
  const translated = hasTranslation(lang, row.labelKey)
  return (
    <li>
      <a
        href={`tel:${row.dial}`}
        className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-surface-secondary"
      >
        <div className="min-w-0" dir={dir}>
          <p className="text-lg font-medium text-text-primary">{t(lang, row.labelKey)}</p>
          {translated && (
            <p className="text-sm text-text-secondary" dir="ltr">
              {row.label}
            </p>
          )}
          {row.note && (
            <p className="text-sm text-text-muted" dir="ltr">
              {row.note}
            </p>
          )}
        </div>
        <span className="text-2xl font-bold tabular-nums text-desert-green shrink-0 whitespace-nowrap">
          {row.number}
        </span>
      </a>
    </li>
  )
}
