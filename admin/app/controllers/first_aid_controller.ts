import type { HttpContext } from '@adonisjs/core/http'
import { FirstAidService } from '#services/first_aid_service'

/**
 * First Aid Manuals (NOMAD India).
 *
 * One Inertia page plus a small JSON API. Manual ids come from a fixed list in
 * constants/first_aid_manuals.ts, so no user-supplied URL or path is ever used:
 * an unknown id is a 404.
 */
export default class FirstAidController {
  private get service() {
    return new FirstAidService()
  }

  /** GET /first-aid */
  async index({ inertia }: HttpContext) {
    return inertia.render('first-aid', {
      manuals: await this.service.list(),
    })
  }

  /** GET /api/first-aid/manuals */
  async list() {
    return { manuals: await this.service.list() }
  }

  /** POST /api/first-aid/manuals/:id/download */
  async download({ params, response }: HttpContext) {
    const started = this.service.startDownload(String(params.id ?? ''))
    if (!started) {
      return response.notFound({ message: 'Unknown manual' })
    }
    return { success: true }
  }

  /** DELETE /api/first-aid/manuals/:id */
  async remove({ params, response }: HttpContext) {
    const removed = await this.service.remove(String(params.id ?? ''))
    if (!removed) {
      return response.notFound({ message: 'Unknown manual' })
    }
    return { success: true }
  }

  /** GET /first-aid/manuals/:id.pdf — the downloaded PDF, shown in the browser. */
  async file({ params, response }: HttpContext) {
    const path = await this.service.installedPath(String(params.id ?? ''))
    if (!path) {
      return response.notFound({ message: 'This manual has not been downloaded yet' })
    }
    response.header('Content-Type', 'application/pdf')
    response.header('Content-Disposition', `inline; filename="${params.id}.pdf"`)
    return response.download(path)
  }
}
