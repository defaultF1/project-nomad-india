import { open, rename } from 'node:fs/promises'
import { join } from 'node:path'
import logger from '@adonisjs/core/services/logger'
import { doResumableDownloadWithRetry } from '../utils/downloads.js'
import { deleteFileIfExists, ensureDirectoryExists, getFileStatsIfExists } from '../utils/fs.js'
import {
  FIRST_AID_MANUALS,
  findFirstAidManual,
  type FirstAidManual,
} from '../../constants/first_aid_manuals.js'
import type { FirstAidManualStatus } from '../../types/first_aid.js'

interface InFlight {
  percent: number
  /** Lets remove() stop a download that is still running. */
  abort: AbortController
}

const PDF_MIME_TYPES = ['application/pdf', 'application/octet-stream']
const PDF_MAGIC = '%PDF-'

/**
 * Downloads first aid manuals from their publishers onto this device and
 * reports their state. The manuals are copyrighted, so nothing is bundled:
 * the files only ever exist in this install's storage directory.
 *
 * Progress and errors are kept in memory (module scope, so every controller
 * instance sees the same view). A restart mid-download simply shows the manual
 * as not installed again. The next attempt resumes the partial file only when
 * the publisher's server supports range requests; the Indian Red Cross host
 * does not, so those two start again from the beginning.
 */
const inFlight = new Map<string, InFlight>()
const lastError = new Map<string, string>()

export class FirstAidService {
  private readonly storageDir = join(process.cwd(), 'storage', 'first-aid')

  filePath(id: string): string {
    return join(this.storageDir, `${id}.pdf`)
  }

  async list(): Promise<FirstAidManualStatus[]> {
    return Promise.all(FIRST_AID_MANUALS.map((manual) => this.statusOf(manual)))
  }

  private async statusOf(manual: FirstAidManual): Promise<FirstAidManualStatus> {
    const active = inFlight.get(manual.id)
    if (active) {
      return {
        ...manual,
        state: 'downloading',
        percent: active.percent,
        installedBytes: null,
        error: null,
      }
    }

    const stats = await getFileStatsIfExists(this.filePath(manual.id))
    if (stats) {
      return {
        ...manual,
        state: 'installed',
        percent: null,
        installedBytes: Number(stats.size),
        error: null,
      }
    }

    const error = lastError.get(manual.id) ?? null
    return {
      ...manual,
      state: error ? 'error' : 'not_installed',
      percent: null,
      installedBytes: null,
      error,
    }
  }

  /**
   * Start a download in the background. Returns false when the id is unknown.
   * Safe to call twice: a download already in flight is left alone.
   */
  startDownload(id: string): boolean {
    const manual = findFirstAidManual(id)
    if (!manual) return false
    if (inFlight.has(id)) return true

    const abort = new AbortController()
    inFlight.set(id, { percent: 0, abort })
    lastError.delete(id)

    // Deliberately not awaited: the request returns at once and the page polls.
    void this.download(manual, abort.signal)
      .catch((error: unknown) => {
        // remove() cancelled it: that is not a failure to report.
        if (abort.signal.aborted) return
        const message = error instanceof Error ? error.message : String(error)
        logger.error(`[FirstAidService] Download failed for ${id}: ${message}`)
        lastError.set(
          id,
          `Could not download this manual. Check the internet connection and try again, or get it from ${manual.sourcePage}`
        )
      })
      .finally(() => {
        // Only clear our own entry: a new download may have started meanwhile.
        if (inFlight.get(id)?.abort === abort) inFlight.delete(id)
      })

    return true
  }

  /** Where a download is staged before it is checked and renamed into place. */
  private stagingPath(id: string): string {
    return `${this.filePath(id)}.download`
  }

  private async download(manual: FirstAidManual, signal: AbortSignal): Promise<void> {
    await ensureDirectoryExists(this.storageDir)
    const finalPath = this.filePath(manual.id)
    // Download beside the final name so a file that fails the PDF check below
    // is never visible as an installed manual.
    const stagingPath = this.stagingPath(manual.id)

    await doResumableDownloadWithRetry({
      signal,
      url: manual.url,
      filepath: stagingPath,
      timeout: 30000,
      max_retries: 3,
      allowedMimeTypes: PDF_MIME_TYPES,
      onProgress: (progress) => {
        const entry = inFlight.get(manual.id)
        if (!entry || progress.totalBytes <= 0) return
        entry.percent = Math.min(
          100,
          Math.round((progress.downloadedBytes / progress.totalBytes) * 100)
        )
      },
    })

    // A moved file can come back as an HTML page with a 200 status (the Indian
    // Red Cross site does exactly this for its old links), so check the bytes.
    if (!(await this.looksLikePdf(stagingPath))) {
      await deleteFileIfExists(stagingPath)
      throw new Error(`Downloaded file from ${manual.url} is not a PDF`)
    }

    await rename(stagingPath, finalPath)
    logger.info(`[FirstAidService] Installed ${manual.id}`)
  }

  private async looksLikePdf(path: string): Promise<boolean> {
    const handle = await open(path, 'r')
    try {
      const buffer = Buffer.alloc(PDF_MAGIC.length)
      const { bytesRead } = await handle.read(buffer, 0, PDF_MAGIC.length, 0)
      return bytesRead === PDF_MAGIC.length && buffer.toString('latin1') === PDF_MAGIC
    } finally {
      await handle.close()
    }
  }

  /**
   * Remove a manual, stopping its download if one is running and deleting any
   * partial files. Returns false when the id is unknown.
   */
  async remove(id: string): Promise<boolean> {
    if (!findFirstAidManual(id)) return false
    const active = inFlight.get(id)
    if (active) {
      active.abort.abort()
      inFlight.delete(id)
    }
    const staging = this.stagingPath(id)
    // `.tmp` is where the download helper keeps the bytes received so far.
    for (const path of [this.filePath(id), staging, `${staging}.tmp`]) {
      await deleteFileIfExists(path)
    }
    lastError.delete(id)
    return true
  }

  /** Path of an installed manual, or null when unknown or not downloaded. */
  async installedPath(id: string): Promise<string | null> {
    if (!findFirstAidManual(id)) return null
    const path = this.filePath(id)
    return (await getFileStatsIfExists(path)) ? path : null
  }
}
