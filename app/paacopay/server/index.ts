/**
 * Standalone API server (outside the Vite dev server):
 *   bun run start:server
 * Serves /api/* on PORT (default 8787). In development the same app is mounted
 * into Vite by server/vite-plugin.ts, so this is only needed for other setups.
 */
import { serve } from '@hono/node-server'
import { createAppFromEnv } from './app'

const port = Number(process.env.PORT ?? 8787)
serve({ fetch: createAppFromEnv().fetch, port }, (info) => {
  console.log(`SimpleSave API listening on http://localhost:${info.port}`)
})
