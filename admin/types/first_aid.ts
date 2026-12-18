import type { FirstAidManual } from '../constants/first_aid_manuals.js'

export type FirstAidManualState = 'not_installed' | 'downloading' | 'installed' | 'error'

export interface FirstAidManualStatus extends FirstAidManual {
  state: FirstAidManualState
  /** 0-100 while downloading, otherwise null. */
  percent: number | null
  /** Size on disk in bytes once installed, otherwise null. */
  installedBytes: number | null
  /** Reader-facing reason the last download failed, otherwise null. */
  error: string | null
}
