import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const workspaceRoot = fileURLToPath(new URL('../', import.meta.url))
const appBuild = resolve(workspaceRoot, 'app', 'paacopay', 'dist')
const appIndex = resolve(appBuild, 'index.html')
const appOutput = resolve(workspaceRoot, 'dist', 'app')

if (!existsSync(appIndex)) {
  throw new Error(`App build output is missing: ${appIndex}`)
}

rmSync(appOutput, { recursive: true, force: true })
mkdirSync(dirname(appOutput), { recursive: true })
cpSync(appBuild, appOutput, { recursive: true })
