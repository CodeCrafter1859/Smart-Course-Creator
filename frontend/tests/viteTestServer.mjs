import { createServer as createViteServer } from 'vite'

// Test processes must not invalidate the dependency cache of the running dev server.
export function createServer(options) {
  return createViteServer({ ...options, cacheDir: `node_modules/.vite-tests/${process.pid}` })
}
