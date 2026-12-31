import type { RouterInput } from '@codeanker/api'

import { apiClient } from '@/api'
import { ladeBelegHoch } from '@/helpers/handleUpload'

/** Legt eine Datei bei den eigenen Belegen ab */
export async function legeBelegAb(datei: File, angaben: Omit<RouterInput['finanzen']['belegCreate'], 'dateiId'> = {}) {
  const dateiId = await ladeBelegHoch(datei)
  return apiClient.finanzen.belegCreate.mutate({ ...angaben, dateiId })
}
