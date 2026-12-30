import { z } from 'zod'

import { defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import templates from './schema/templates.js'

export const customFieldsTemplates = defineProtectedQueryProcedure({
  key: 'listTemplates',
  recht: 'einstellungen.bearbeiten',
  inputSchema: z.void(),
  handler: () => templates,
})
