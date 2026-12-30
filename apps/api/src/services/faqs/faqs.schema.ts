import { z } from 'zod'

export const faqSchema = z.strictObject({
  question: z.string().trim().min(1).max(500),
  answer: z.string().max(20_000),
  category: z.string().trim().min(1).max(200),
})
