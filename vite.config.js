import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// On Vercel, files in api/ run as Vercel Functions. `npm run dev` (Vite) doesn't run them,
// so in development this plugin answers /api/translate with the same api/translate.js code.
// Its secret (AZURE_TRANSLATOR_*) is read from .env.local only here, on the dev server side:
// it is never given to the browser (only VITE_ variables are).
function devApi(env) {
  return {
    name: 'dev-api',
    apply: 'serve',
    configureServer(server) {
      for (const [name, value] of Object.entries(env)) process.env[name] ??= value
      server.middlewares.use('/api/translate', async (req, res) => {
        try {
          const { default: handler } = await server.ssrLoadModule('/api/translate.js')
          await handler(req, res)
        } catch (err) {
          console.error(err)
          res.statusCode = 500
          res.end('{"error":"Dev API failed."}')
        }
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react(), devApi(loadEnv(mode, process.cwd(), 'AZURE_TRANSLATOR_'))],
}))
