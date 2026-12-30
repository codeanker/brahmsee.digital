import { TRPCClientError } from '@trpc/client'

/** Die Anfrage hat den Server nicht erreicht. Antwortet er mit einem Fehler, steht dessen Status in `data`. */
export const istNetzfehler = (error: unknown) => error instanceof TRPCClientError && !error.data
