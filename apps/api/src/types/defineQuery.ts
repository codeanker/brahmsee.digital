import { setProperty } from 'dot-prop'
import z from 'zod'

const ZPaginationSchema = z.strictObject({
  skip: z.number().optional(),
  take: z.number().max(100).optional(),
})

export const defineQuery = <TFilter extends z.AnyZodObject, TOrderBy extends z.ZodArray<z.AnyZodTuple>>({
  filter,
  orderBy,
}: {
  filter: TFilter
  orderBy: TOrderBy
}) => {
  return z.strictObject({
    pagination: ZPaginationSchema,
    filter: filter,
    orderBy: orderBy,
  })
}

export function getOrderBy<T extends string>(orderBy: Array<[T, 'asc' | 'desc']>) {
  return orderBy.map(([field, order]) => {
    const result = {} as { [key in T]: 'asc' | 'desc' }

    setProperty(result, field, order)
    return result
  })
}
