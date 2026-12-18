/**
 * First aid manuals offered by NOMAD India.
 *
 * These documents are copyrighted by their publishers and carry no open
 * licence, so they are NOT stored in this repository. The app downloads each
 * one from the publisher's own server onto the user's device, on request, and
 * then serves the local copy offline.
 *
 * `url` is the direct file link; `sourcePage` is the publisher's page that
 * links to it. Publishers move files (the Indian Red Cross links changed when
 * its site was rebuilt), so if a download starts failing, open `sourcePage`,
 * find the new link and update `url`. Last checked: 2026-12-18.
 */

export interface FirstAidManual {
  /** Stable id; also the on-disk filename (`<id>.pdf`). */
  id: string
  title: string
  /** Language of the document itself. */
  language: string
  publisher: string
  description: string
  url: string
  sourcePage: string
  /** Approximate download size in MB, for display before downloading. */
  sizeMb: number
}

export const FIRST_AID_MANUALS: FirstAidManual[] = [
  {
    id: 'indian-first-aid-manual-en',
    title: 'Indian First Aid Manual (7th edition, 2016)',
    language: 'English',
    publisher: 'Indian Red Cross Society and St John Ambulance (India)',
    description:
      'The standard Indian first aid reference: bleeding, burns, fractures, CPR, choking, poisoning, bites and stings, heat and cold injuries.',
    url: 'https://ircsstoragedev.blob.core.windows.net/wordpresswebsite/2024/03/FA-manual-3.pdf',
    sourcePage: 'https://www.indianredcross.org/ircs/ourpublications/',
    sizeMb: 10.3,
  },
  {
    id: 'indian-first-aid-manual-hi',
    title: 'भारतीय प्राथमिक चिकित्सा पुस्तिका (Indian First Aid Manual, Hindi)',
    language: 'Hindi',
    publisher: 'Indian Red Cross Society and St John Ambulance (India)',
    description: 'The Hindi edition of the Indian First Aid Manual.',
    url: 'https://ircsstoragedev.blob.core.windows.net/wordpresswebsite/2024/03/IFAM_Hindi-1.pdf',
    sourcePage: 'https://www.indianredcross.org/ircs/ourpublications/',
    sizeMb: 10.9,
  },
  {
    id: 'snakebite-treatment-guidelines-en',
    title: 'Standard Treatment Guidelines: Management of Snake Bite',
    language: 'English',
    publisher: 'Ministry of Health and Family Welfare, Government of India',
    description:
      'National guidance on snakebite first aid and hospital treatment, including what not to do before reaching care.',
    url: 'https://ncdc.mohfw.gov.in/uploads/pdf/Standard-Treatment-Guidelines-for-Management-of-Snake-Bite.pdf',
    sourcePage: 'https://ncdc.mohfw.gov.in',
    sizeMb: 5.1,
  },
]

export function findFirstAidManual(id: string): FirstAidManual | undefined {
  return FIRST_AID_MANUALS.find((m) => m.id === id)
}
