#!/usr/bin/env node
/**
 * Load Google Tag Manager on the cloned static pages, after consent only.
 *
 * The pages cloned from Squarespace are plain HTML in public/, so the React
 * layout's Tag Manager component never runs on them. They do carry the FFC
 * cookie notice, which stores the visitor's choice in the `cookie-consent`
 * cookie. This step runs after `next build` and adds a loader to every page in
 * out/ that has the notice. The loader requests nothing from Google until the
 * visitor accepts, keeps all advertising signals denied, and clears the
 * Analytics cookies when an earlier Accept is changed to Decline.
 *
 * The container id is read from src/lib/analytics.config.ts, so there is one
 * place to change it. An empty id means "no container yet": nothing is added.
 *
 *   node scripts/ffc-inject-analytics.mjs [outDir]       (default: out)
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const LOADER_ID = 'ffc-analytics-loader'
const NOTICE = 'id="ffc-cookie-notice"'

/** Read GTM_ID from the config source. Throws when the line is missing or malformed. */
export function readGtmId(source) {
  const match = source.match(/^export const GTM_ID: string = '([^']*)'/m)
  if (!match) throw new Error('GTM_ID not found in analytics.config.ts')
  const id = match[1].trim()
  if (id && !/^GTM-[A-Z0-9]+$/.test(id)) throw new Error(`GTM_ID is not a container id: ${id}`)
  return id
}

/** The loader's JavaScript for one container id. */
export function loaderCode(id) {
  return `(function(){
var loaded=false;
window.dataLayer=window.dataLayer||[];
function gtag(){window.dataLayer.push(arguments);}
function allowed(){
var m=document.cookie.match(/(?:^|;\\s*)cookie-consent=([^;]*)/);
if(!m)return false;
try{return JSON.parse(decodeURIComponent(m[1])).analytics===true;}catch(e){return false;}
}
function apply(){
var ok=allowed();
if(!loaded){
if(!ok)return;
loaded=true;
gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'granted'});
window.dataLayer.push({'gtm.start':new Date().getTime(),event:'gtm.js'});
var s=document.createElement('script');
s.async=true;
s.src='https://www.googletagmanager.com/gtm.js?id=${id}';
document.head.appendChild(s);
return;
}
gtag('consent','update',{analytics_storage:ok?'granted':'denied'});
if(!ok)clearCookies();
}
function clearCookies(){
var host=location.hostname.split('.');
document.cookie.split(';').forEach(function(c){
var n=c.split('=')[0].trim();
if(n!=='_ga'&&n.indexOf('_ga_')!==0)return;
document.cookie=n+'=; path=/; max-age=0';
for(var i=0;i<host.length-1;i++)document.cookie=n+'=; path=/; max-age=0; domain='+host.slice(i).join('.');
});
}
document.addEventListener('click',function(e){
var t=e.target;
if(t&&t.getAttribute&&t.getAttribute('data-ffc-consent'))apply();
});
apply();
})();`
}

/** The loader as an inline script element. */
export function loaderScript(id) {
  return `<script id="${LOADER_ID}">${loaderCode(id)}</script>`
}

/** Add the loader to one page. Returns the page unchanged when it does not apply. */
export function injectLoader(html, id) {
  if (!id || !html.includes(NOTICE) || html.includes(`id="${LOADER_ID}"`)) return html
  const end = html.lastIndexOf('</body>')
  if (end === -1) throw new Error('page has the cookie notice but no </body>')
  return html.slice(0, end) + loaderScript(id) + html.slice(end)
}

function run(outDir) {
  const root = resolve(fileURLToPath(new URL('..', import.meta.url)))
  const id = readGtmId(readFileSync(join(root, 'src/lib/analytics.config.ts'), 'utf8'))
  if (!id) {
    console.log('[ffc-inject-analytics] GTM_ID is empty, nothing added')
    return
  }
  let count = 0
  for (const name of readdirSync(outDir, { recursive: true })) {
    if (!String(name).endsWith('.html')) continue
    const file = join(outDir, String(name))
    const html = readFileSync(file, 'utf8')
    const next = injectLoader(html, id)
    if (next !== html) {
      writeFileSync(file, next)
      count++
    }
  }
  if (count === 0) throw new Error('no page with the cookie notice was found')
  console.log(`[ffc-inject-analytics] ${id} added to ${count} pages`)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  run(resolve(process.argv[2] || 'out'))
}
