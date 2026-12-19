/**
 * India emergency numbers and helplines (NOMAD India).
 *
 * Only numbers confirmed against an official or parliamentary source are
 * listed here; `source` records where each one was checked. Numbers that could
 * not be confirmed (for example 1078, 1073) or that differ from state to state
 * (1070, 1077, 1091, 104) are deliberately left out. 112 works in every state
 * and union territory; several helplines do not, and their notes say so.
 * Re-verify this list before every release: helplines are merged and renumbered
 * from time to time (182 was folded into 139, KIRAN into 14416).
 *
 * `labelKey` indexes into EMERGENCY_TRANSLATIONS (emergency_i18n.ts); `label`
 * is the English text and the fallback for every language.
 */

export type EmergencyGroupId = 'emergency' | 'health' | 'safety' | 'travel' | 'help'

export interface EmergencyNumber {
  /** Stable key, also the translation key. */
  labelKey: string
  /** Number as shown to the reader. */
  number: string
  /** Digits only, for the tel: link. */
  dial: string
  group: EmergencyGroupId
  /** English label (fallback for all languages). */
  label: string
  /** Short English note on scope or hours, shown under the label. */
  note?: string
  /** Where the number was verified. */
  source: string
}

export const EMERGENCY_VERIFIED_ON = '2026-12-18'

export const EMERGENCY_GROUP_ORDER: EmergencyGroupId[] = [
  'emergency',
  'health',
  'safety',
  'travel',
  'help',
]

export const EMERGENCY_GROUP_LABELS: Record<EmergencyGroupId, string> = {
  emergency: 'Emergency',
  health: 'Health',
  safety: 'Safety and protection',
  travel: 'Travel',
  help: 'Help and advice',
}

export const EMERGENCY_NUMBERS_IN: EmergencyNumber[] = [
  {
    labelKey: 'all',
    number: '112',
    dial: '112',
    group: 'emergency',
    label: 'All emergencies',
    note: 'Police, fire and medical. Works in every state and union territory.',
    source: 'https://www.ncw.gov.in/other-useful-helplines/',
  },
  {
    labelKey: 'police',
    number: '100',
    dial: '100',
    group: 'emergency',
    label: 'Police',
    source: 'https://dot.gov.in/access-services/allotment-short-codes',
  },
  {
    labelKey: 'fire',
    number: '101',
    dial: '101',
    group: 'emergency',
    label: 'Fire',
    source: 'https://pib.gov.in/PressReleasePage.aspx?PRID=2116557',
  },
  {
    labelKey: 'ambulance',
    number: '108',
    dial: '108',
    group: 'emergency',
    label: 'Ambulance',
    note: 'Emergency and trauma care. Available in most states.',
    source: 'https://sansad.in/getFile/loksabhaquestions/annex/185/AU3368_6xS0Z8.pdf?source=pqals',
  },
  {
    labelKey: 'maternal',
    number: '102',
    dial: '102',
    group: 'health',
    label: 'Pregnancy and infant ambulance',
    note: 'Patient transport, mainly for pregnant women and children. Available in most states.',
    source: 'https://sansad.in/getFile/loksabhaquestions/annex/185/AU3368_6xS0Z8.pdf?source=pqals',
  },
  {
    labelKey: 'mental',
    number: '14416',
    dial: '14416',
    group: 'health',
    label: 'Mental health support',
    note: 'Tele-MANAS, 24 hours, 20 languages.',
    source:
      'https://static.pib.gov.in/WriteReadData/specificdocs/documents/2024/oct/doc20241013415701.pdf',
  },
  {
    labelKey: 'poison',
    number: '1800-116-117',
    dial: '1800116117',
    group: 'health',
    label: 'Poison information',
    note: 'National Poisons Information Centre, AIIMS New Delhi, 24 hours.',
    source: 'https://aiims.edu/index.php/en/npic_intro',
  },
  {
    labelKey: 'child',
    number: '1098',
    dial: '1098',
    group: 'safety',
    label: 'Child helpline',
    source: 'https://sansad.in/getFile/loksabhaquestions/annex/186/AU1053_iVvXp2.pdf?source=pqals',
  },
  {
    labelKey: 'women',
    number: '181',
    dial: '181',
    group: 'safety',
    label: 'Women helpline',
    note: '24 hours. Runs in most states; if it does not connect, dial 112.',
    source: 'https://www.myscheme.gov.in/schemes/whl-181',
  },
  {
    labelKey: 'senior',
    number: '14567',
    dial: '14567',
    group: 'safety',
    label: 'Senior citizens helpline',
    note: 'Elderline, 8 am to 8 pm every day. Available in most states.',
    source: 'https://pib.gov.in/PressReleasePage.aspx?PRID=1759358',
  },
  {
    labelKey: 'cyber',
    number: '1930',
    dial: '1930',
    group: 'safety',
    label: 'Cyber fraud',
    note: 'Report online financial fraud as soon as it happens.',
    source: 'https://i4c.mha.gov.in/',
  },
  {
    labelKey: 'rail',
    number: '139',
    dial: '139',
    group: 'travel',
    label: 'Railway help',
    note: 'Rail Madad: security, medical and enquiries.',
    source: 'https://railmadad.indianrailways.gov.in/madad/final/home.jsp',
  },
  {
    labelKey: 'highway',
    number: '1033',
    dial: '1033',
    group: 'travel',
    label: 'National highway emergency',
    note: '24 hours, on national highways.',
    source:
      'https://newsonair.gov.in/nhai-to-upgrade-1033-national-highway-helpline-with-advanced-technology/',
  },
  {
    labelKey: 'sea',
    number: '1554',
    dial: '1554',
    group: 'travel',
    label: 'Sea rescue (Coast Guard)',
    source: 'https://indiancoastguard.gov.in/search-and-rescue',
  },
  {
    labelKey: 'tourist',
    number: '1363',
    dial: '1363',
    group: 'travel',
    label: 'Tourist helpline',
    note: '24 hours, 12 languages.',
    // The Ministry of Tourism's own PDF links return "not found" to automated
    // requests, so this cites an Indian embassy page that states the same facts.
    source: 'https://www.indembassysweden.gov.in/page/tourist-help-line-in-india/',
  },
  {
    labelKey: 'lpg',
    number: '1906',
    dial: '1906',
    group: 'help',
    label: 'LPG gas leak',
    note: '24 hours, for Indane, Bharatgas and HP Gas cylinders.',
    source: 'https://hindustanpetroleum.com/pages/Complaints-and-Feedback',
  },
  {
    labelKey: 'farmer',
    number: '1800-180-1551',
    dial: '18001801551',
    group: 'help',
    label: 'Kisan Call Centre',
    note: 'Farming advice, 6 am to 10 pm, 22 languages.',
    source: 'https://mkisan.gov.in/Home/AboutKCC',
  },
  {
    labelKey: 'legal',
    number: '15100',
    dial: '15100',
    group: 'help',
    label: 'Free legal aid',
    source: 'https://nalsa.gov.in',
  },
  {
    labelKey: 'consumer',
    number: '1915',
    dial: '1915',
    group: 'help',
    label: 'Consumer helpline',
    note: '8 am to 8 pm, closed on national holidays. Also 1800-11-4000.',
    source: 'https://www.consumerhelpline.gov.in',
  },
]
