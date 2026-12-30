import type { HttpBindings } from '@hono/node-server'
import { Hono } from 'hono'

type Bindings = HttpBindings & {
  /* ... */
}

export function makeApp() {
  return new Hono<{ Bindings: Bindings }>()
}
