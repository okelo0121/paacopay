import { spawn, type ChildProcess } from 'node:child_process'
import { loadEnv, type Plugin } from 'vite'

const API_PORT = Number(process.env.API_PORT ?? 8787)

/**
 * Runs the Hono API (server/index.ts) as a Bun child process next to the Vite
 * dev server and proxies /api to it, so `bun run dev` starts the whole app.
 * The browser only ever talks to the Vite origin. Non-VITE_ variables
 * (CIRCLE_API_KEY, SESSION_SECRET) reach the API process only; Vite never
 * ships them to the browser.
 */
export function apiPlugin(): Plugin {
  let child: ChildProcess | undefined

  return {
    name: 'simplesave-api',
    config(_config, { mode }) {
      const env = loadEnv(mode, process.cwd(), '')
      for (const [key, value] of Object.entries(env)) {
        if (process.env[key] === undefined) process.env[key] = value
      }
      return {
        server: {
          proxy: { '/api': { target: `http://localhost:${API_PORT}`, changeOrigin: true } },
        },
      }
    },
    configureServer(server) {
      child = spawn('bun', ['--watch', 'run', 'server/index.ts'], {
        stdio: 'inherit',
        env: { ...process.env, PORT: String(API_PORT) },
      })
      child.on('error', (error) => {
        server.config.logger.error(`SimpleSave API failed to start: ${error.message}`)
      })
      const stop = () => {
        child?.kill()
        child = undefined
      }
      server.httpServer?.on('close', stop)
      process.once('exit', stop)
    },
  }
}
