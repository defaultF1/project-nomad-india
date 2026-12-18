import { useEffect, useState } from 'react'
import { INDIA_LANGUAGES, t } from '../../../constants/emergency_i18n'

const STORAGE_KEY = 'nomad-india.language'

function readSavedLanguage(): string {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY)
    if (saved && INDIA_LANGUAGES.some((l) => l.code === saved)) return saved
  } catch {
    // localStorage can be unavailable (private mode); fall through to English.
  }
  return 'en'
}

/**
 * Language choice for the NOMAD India pages, remembered per browser. The rest
 * of the app is English-only, so this is deliberately local to these pages.
 */
export function useIndiaLanguage() {
  const [lang, setLangState] = useState<string>('en')

  // Read after mount so server-rendered and first client markup agree.
  useEffect(() => {
    setLangState(readSavedLanguage())
  }, [])

  const setLang = (code: string) => {
    setLangState(code)
    try {
      window.localStorage.setItem(STORAGE_KEY, code)
    } catch {
      // Not persisted; the choice still applies for this visit.
    }
  }

  const language = INDIA_LANGUAGES.find((l) => l.code === lang) ?? INDIA_LANGUAGES[0]
  return { lang, setLang, language }
}

export default function LanguagePicker({
  lang,
  onChange,
}: {
  lang: string
  onChange: (code: string) => void
}) {
  return (
    <label className="inline-flex items-center gap-2 text-sm text-text-secondary">
      <span>{t(lang, 'language')}</span>
      <select
        value={lang}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-md border border-border-default bg-surface-primary text-text-primary px-2 py-1.5 text-base"
        aria-label="Language"
      >
        {INDIA_LANGUAGES.map((l) => (
          <option key={l.code} value={l.code}>
            {l.code === 'en' ? l.name : `${l.name} (${l.english})`}
          </option>
        ))}
      </select>
    </label>
  )
}
