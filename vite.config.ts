import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'

// Generate the offline manifest from the actual build, including lazy chunks and fonts.
export default defineConfig({
  plugins: [
    react(),
    tailwind(),
    {
      name: 'offline-shell',
      apply: 'build',
      generateBundle(_, bundle) {
        const assets = ['/', '/icon.svg', ...Object.keys(bundle).map((x) => '/' + x)]
        this.emitFile({
          type: 'asset',
          fileName: 'sw.js',
          source: `
const cacheName='showdown-${Date.now()}'
self.addEventListener('install', e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(${JSON.stringify(assets)}))))
self.addEventListener('activate', e=>e.waitUntil(Promise.all([
  clients.claim(), caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('showdown-') && k!==cacheName).map(k=>caches.delete(k))))
])))
self.addEventListener('fetch', e=>{
  const r=e.request, url=new URL(r.url)
  if (r.method==='GET' && url.origin===location.origin && (r.mode==='navigate' || url.pathname.startsWith('/assets/') || url.pathname==='/icon.svg'))
    e.respondWith(caches.open(cacheName).then(c=>c.match(r.mode==='navigate'?'/':url.pathname,{ignoreVary:true})).then(hit=>hit||fetch(r)))
})`,
        })
      },
    },
  ],
  test: { include: ['tests/*.test.ts'] },
})
