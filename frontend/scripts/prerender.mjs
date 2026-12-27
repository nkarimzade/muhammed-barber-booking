// After `vite build`: writes every public page as its own HTML file with its text and its head in it, so that a search engine
// reads the page without running the site's script. The browser then takes over as before.
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const root = path.resolve(import.meta.dirname, '..')
const dist = path.join(root, 'dist')
const server = path.join(root, 'dist-ssr')
const { headFor, pages, render, siteUrl } = await import(pathToFileURL(path.join(server, 'entry-server.js')).href)
const template = fs.readFileSync(path.join(dist, 'index.html'), 'utf8')

for (const mark of ['<!--head-->', '<div id="root"></div>']) {
  if (!template.includes(mark)) throw new Error(`index.html has lost ${mark}`)
}

const write = (file, head, body) =>
  fs.writeFileSync(path.join(dist, file), template.replace('<!--head-->', () => head).replace('<div id="root"></div>', () => `<div id="root">${body}</div>`))

for (const address of Object.keys(pages)) {
  const body = render(address)
  if (!body.includes('<h1')) throw new Error(`${address} came out without a heading`)
  write(address === '/' ? 'index.html' : `${address.slice(1)}.html`, headFor(address), body)
}
write('404.html', headFor('/404'), render('/404'))
write('admin.html', headFor('/admin'), '')

const today = new Date().toISOString().slice(0, 10)
fs.writeFileSync(path.join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${Object.keys(pages).map((address) => `  <url><loc>${siteUrl}${address}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
</urlset>
`)
fs.rmSync(server, { recursive: true, force: true })
console.log(`${Object.keys(pages).length} pages written as HTML`)
