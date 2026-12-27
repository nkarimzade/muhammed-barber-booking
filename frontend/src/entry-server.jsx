// Used only while building: turns a page into HTML (scripts/prerender.mjs).
import { renderToString } from 'react-dom/server'
import { StaticRouter } from 'react-router-dom'
import App from './App.jsx'

export { headFor, pages, siteUrl } from './seo.js'
export const render = (path) => renderToString(<StaticRouter location={path}><App /></StaticRouter>)
