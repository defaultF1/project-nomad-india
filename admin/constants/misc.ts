
export const NOMAD_API_DEFAULT_BASE_URL = 'https://api.projectnomad.us'

/**
 * NOMAD India: this fork's own GitHub repository and Docker image. Update checks
 * and updates must look here, not at upstream. Checking upstream's releases would
 * offer versions that do not exist as an image of this fork.
 */
export const NOMAD_GITHUB_REPO = 'defaultF1/project-nomad-india'
export const NOMAD_RELEASES_API_URL = `https://api.github.com/repos/${NOMAD_GITHUB_REPO}/releases`
export const NOMAD_IMAGE_REPO = 'ghcr.io/defaultf1/project-nomad-india'
export const NOMAD_RAW_CONTENT_BASE_URL = `https://github.com/${NOMAD_GITHUB_REPO}/raw/refs/heads/main`
