import { defineConfig, mergeConfig } from 'vite'
import type { ConfigEnv, UserConfigExport } from 'vite'
import base from './vite.config.ts'
import { mockApi } from './vite.mock.ts'

// Dev-Konfiguration mit Mock-API: `npx vite --config vite.mock.config.ts` (siehe scripts/dev.sh).
// Übernimmt vite.config.ts unverändert und hängt nur das Mock-Plugin an.
// Wenn vite.config.ts das Plugin später selbst einbindet, wird diese Datei überflüssig.
export default defineConfig(async (env: ConfigEnv) => {
  const exported = base as UserConfigExport
  const resolved = typeof exported === 'function' ? await exported(env) : await exported
  return mergeConfig(resolved, { plugins: [mockApi()] })
})
