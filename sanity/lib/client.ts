import { createClient } from 'next-sanity'
import { apiVersion, dataset, projectId } from '../env'

// Read-only client for public datasets. No token: never ship write tokens to the browser.
export const client = createClient({ projectId, dataset, apiVersion, useCdn: false })
