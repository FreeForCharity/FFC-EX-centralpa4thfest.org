#!/usr/bin/env node
/**
 * Load Google Tag Manager on the cloned static pages, with FFC's regional
 * Google Consent Mode v2 defaults (same model as src/lib/consent-mode.ts).
 *
 * The pages cloned from Squarespace are plain HTML in public/, so the React
 * layout's Tag Manager component never runs on them. They do carry the FFC
 * cookie notice, which stores the visitor's choice in the `cookie-consent`
 * cookie. This step runs after `next build` and adds a loader to every page in
 * out/ that has the notice.
 *
 * Consent, as Google's EU User Consent Policy and US state law require and no
 * more: in the EEA, the UK and Switzerland every storage type is denied until
 * the visitor accepts (Google picks the regional default from the visitor's
 * IP, and the tag sends only cookieless pings). Everywhere else analytics is
 * granted from the first page view. Advertising storage is granted outside
 * those regions too, unless the browser sends Global Privacy Control or the
 * visitor stored the FFC sale/share opt-out; ad personalisation stays denied.
 * A stored Accept or Decline is applied as a `consent update`, and Decline
 * clears the Analytics and advertising cookies.
 *
 * The footer's "Do Not Sell or Share My Personal Information" link (the
 * policies promise it) stores the opt-out, denies advertising at once and
 * clears the advertising cookies. It is hidden in the page's HTML and shown
 * here, so it never appears on a page where it would do nothing.
 *
 * Once Tag Manager is loaded, the loader also sends the site's conversion
 * events to the data layer (the container turns them into GA4 events):
 *   donate_click        Give Lively, or a Zeffy donation or peer-to-peer form
 *   shop_click / vip_ticket_click / membership_click / sponsor_click /
 *   vendor_click / car_show_click / auction_click
 *                       a Zeffy ticketing form, named by the words in its
 *                       address (ZEFFY_KINDS); ticket_click when none match
 *   register_4k_click   Firecracker 4K registration on RunSignup
 *   volunteer_click     the volunteer Google Form, or the 4K volunteer sign-up
 *                       on RunSignup
 *   email_click         mailto: link (address only, never the prefilled body)
 *   phone_click         tel: link
 *   sponsor_form_send / volunteer_form_send / newsletter_signup / form_send
 *                       a form that passed its checks (squarespace-static.js
 *                       fires `ffc:form-send`); no answers are sent
 * Other Zeffy, RunSignup and Google links (privacy pages, the survey) send
 * nothing. Nor does the Zeffy newsletter link, because the newsletter box has
 * already sent newsletter_signup by the time that link is shown.
 *
 * Tag Manager only passes on event names its trigger lists, so a new name here
 * needs adding there (container GTM-KF4SCM6B) before GA4 can show it.
 *
 * Board members mark a device as internal by opening any page with
 * `?internal=1` (`?internal=0` undoes it). The flag lives in localStorage and
 * sets `traffic_type: internal` on every hit (a gtag `set`, so the automatic
 * page_view carries it too), which GA4's internal-traffic filter drops.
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

/**
 * ISO 3166 regions where Google's EU User Consent Policy requires opt-in:
 * EU 27, the other EEA states (IS, LI, NO), the UK and Switzerland. Same list
 * as EU_CONSENT_REGIONS in src/lib/consent-mode.ts (a test keeps them equal).
 */
export const EU_CONSENT_REGIONS = [
  'AT',
  'BE',
  'BG',
  'HR',
  'CY',
  'CZ',
  'DK',
  'EE',
  'FI',
  'FR',
  'DE',
  'GR',
  'HU',
  'IE',
  'IT',
  'LV',
  'LT',
  'LU',
  'MT',
  'NL',
  'PL',
  'PT',
  'RO',
  'SK',
  'SI',
  'ES',
  'SE',
  'IS',
  'LI',
  'NO',
  'GB',
  'CH',
]
export const SALE_SHARE_OPT_OUT_KEY = 'ffc-sale-share-opt-out'
export const OPT_OUT_LINK_ID = 'ffc-sale-share-link'
export const WAIT_FOR_UPDATE_MS = 500

/** The volunteer Google Form. Other Google Forms (the survey) are not sign-ups. */
export const VOLUNTEER_FORM_ID = '1FAIpQLSe4so_CR6y1BMqJUdJ-Yk7PZYeCFxqp4Mt2l2BQ_uqR99qfPQ'

/**
 * Zeffy sells everything through "ticketing" forms, so the words in the form's
 * address say what the link is for. First match wins; whole words only.
 */
export const ZEFFY_KINDS = [
  ['shop', 'shop_click'],
  ['vip', 'vip_ticket_click'],
  ['membership', 'membership_click'],
  ['sponsor', 'sponsor_click'],
  ['vendor', 'vendor_click'],
  ['car-show', 'car_show_click'],
  ['auction', 'auction_click'],
]

/** The loader's JavaScript for one container id. */
export function loaderCode(id) {
  return `(function(){
window.dataLayer=window.dataLayer||[];
function gtag(){window.dataLayer.push(arguments);}
var adsDenied=false;
try{
if(navigator.globalPrivacyControl===true)adsDenied=true;
if(localStorage.getItem('${SALE_SHARE_OPT_OUT_KEY}')==='true')adsDenied=true;
}catch(e){}
window.__ffcSaleShareOptOut=adsDenied;
gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied',functionality_storage:'granted',personalization_storage:'denied',security_storage:'granted',wait_for_update:${WAIT_FOR_UPDATE_MS},region:${JSON.stringify(EU_CONSENT_REGIONS)}});
gtag('consent','default',{ad_storage:adsDenied?'denied':'granted',ad_user_data:adsDenied?'denied':'granted',ad_personalization:'denied',analytics_storage:'granted',functionality_storage:'granted',personalization_storage:'denied',security_storage:'granted',wait_for_update:${WAIT_FOR_UPDATE_MS}});
gtag('set','url_passthrough',true);
gtag('set','ads_data_redaction',true);
function choice(){
var m=document.cookie.match(/(?:^|;\\s*)cookie-consent=([^;]*)/);
if(!m)return null;
try{return JSON.parse(decodeURIComponent(m[1]));}catch(e){return null;}
}
function internal(){
try{
var q=new URLSearchParams(location.search).get('internal');
if(q==='1')localStorage.setItem('ffc-internal','1');
if(q==='0')localStorage.removeItem('ffc-internal');
return localStorage.getItem('ffc-internal')==='1';
}catch(e){return false;}
}
if(internal()){window.dataLayer.push({traffic_type:'internal'});gtag('set',{traffic_type:'internal'});}
function track(name,data){
var o={event:name};
for(var k in data)o[k]=data[k];
window.dataLayer.push(o);
}
function linkEvent(a){
var href=a.getAttribute('href')||'';
var text=(a.textContent||'').replace(/\\s+/g,' ').trim().slice(0,100);
var scheme=href.split(':')[0].toLowerCase();
if(scheme==='mailto')return['email_click',{link_url:href.split('?')[0],link_text:text}];
if(scheme==='tel')return['phone_click',{link_url:href.split('?')[0],link_text:text}];
var host=(a.hostname||'').toLowerCase();
function on(d){return host===d||host.slice(-d.length-1)==='.'+d;}
var path=(a.pathname||'').split('/');
var name=null;
if(on('givelively.org'))name='donate_click';
else if(on('zeffy.com'))name=zeffyEvent(path);
else if(on('runsignup.com')&&path[1]==='Race')name=path[2]==='Volunteer'?'volunteer_click':'register_4k_click';
else if(host==='docs.google.com'&&path.indexOf('${VOLUNTEER_FORM_ID}')!==-1)name='volunteer_click';
return name&&[name,{link_url:a.href,link_text:text}];
}
var ZEFFY_KINDS=${JSON.stringify(ZEFFY_KINDS)};
function zeffyEvent(path){
if(path.indexOf('donation-form')!==-1||path.indexOf('peer-to-peer')!==-1)return'donate_click';
var at=path.indexOf('ticketing');
if(at===-1)return null;
var slug='-'+(path[at+1]||'')+'-';
for(var i=0;i<ZEFFY_KINDS.length;i++)if(slug.indexOf('-'+ZEFFY_KINDS[i][0]+'-')!==-1)return ZEFFY_KINDS[i][1];
return'ticket_click';
}
var FORMS={sponsor:'sponsor_form_send',volunteer:'volunteer_form_send',newsletter:'newsletter_signup'};
var AD_COOKIES=/^(_gcl_.*|_gac_.*|_fbp|fr)$/;
function apply(){
var c=choice();
if(!c)return;
var a=c.analytics===true?'granted':'denied';
var ads=c.marketing===true&&!adsDenied?'granted':'denied';
gtag('consent','update',{analytics_storage:a,ad_storage:ads,ad_user_data:ads,ad_personalization:'denied',personalization_storage:'denied',functionality_storage:c.functional===true?'granted':'denied',security_storage:'granted'});
if(a==='denied')clearCookies(/^(_ga|_ga_.*|_gid|_clck|_clsk)$/);
if(ads==='denied')clearCookies(AD_COOKIES);
}
function clearCookies(names){
var host=location.hostname.split('.');
document.cookie.split(';').forEach(function(c){
var n=c.split('=')[0].trim();
if(!names.test(n))return;
document.cookie=n+'=; path=/; max-age=0';
for(var i=0;i<host.length-1;i++)document.cookie=n+'=; path=/; max-age=0; domain='+host.slice(i).join('.');
});
}
var optOut=document.getElementById('${OPT_OUT_LINK_ID}');
function showOptOut(){
if(!optOut)return;
optOut.parentNode.hidden=false;
if(!adsDenied)return;
var done=document.createElement('span');
done.id=optOut.id;
done.setAttribute('role','status');
done.textContent='Advertising sharing is off';
optOut.parentNode.replaceChild(done,optOut);
optOut=done;
}
if(optOut)optOut.addEventListener('click',function(e){
e.preventDefault();
adsDenied=true;
window.__ffcSaleShareOptOut=true;
try{localStorage.setItem('${SALE_SHARE_OPT_OUT_KEY}','true');}catch(err){}
gtag('consent','update',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
clearCookies(AD_COOKIES);
showOptOut();
});
document.addEventListener('click',function(e){
var t=e.target;
if(t&&t.getAttribute&&t.getAttribute('data-ffc-consent'))apply();
var a=t&&t.closest&&t.closest('a[href]');
var ev=a&&linkEvent(a);
if(ev)track(ev[0],ev[1]);
});
document.addEventListener('ffc:form-send',function(e){
var type=(e.detail&&e.detail.form)||'other';
track(FORMS[type]||'form_send',{form_type:type});
});
if(adsDenied)clearCookies(AD_COOKIES);
showOptOut();
apply();
window.dataLayer.push({'gtm.start':new Date().getTime(),event:'gtm.js'});
var s=document.createElement('script');
s.async=true;
s.src='https://www.googletagmanager.com/gtm.js?id=${id}';
document.head.appendChild(s);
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
