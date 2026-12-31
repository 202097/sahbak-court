'use strict';

const {
  getCase,
  getVotes,
  caseMetadata,
  applyMetadata,
  HOME_TITLE,
  HOME_DESCRIPTION,
} = require('../lib/og');

const SITE_ORIGIN = (process.env.SITE_ORIGIN || 'https://sahbak-court.vercel.app').replace(/\/$/, '');

function queryValue(req, key) {
  if (req.query && req.query[key] != null) {
    const value = req.query[key];
    return Array.isArray(value) ? String(value[0] || '') : String(value);
  }
  try {
    return new URL(req.url || '/', SITE_ORIGIN).searchParams.get(key) || '';
  } catch (_) {
    return '';
  }
}

module.exports = async function casePage(req, res) {
  const id = queryValue(req, 'c');
  const room = queryValue(req, 'room');
  const canonicalUrl = id
    ? SITE_ORIGIN + '/?c=' + encodeURIComponent(id)
    : room
      ? SITE_ORIGIN + '/c/' + encodeURIComponent(room)
      : SITE_ORIGIN + '/';
  const imageUrl = SITE_ORIGIN + '/og.png';

  let html;
  let row = null;
  let votes = [];
  try {
    const asset = await fetch(SITE_ORIGIN + '/index.html', { redirect: 'follow' });
    if (!asset.ok) throw new Error('Static index returned ' + asset.status);
    html = await asset.text();
  } catch (error) {
    const fallback = '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">'
      + '<title>' + HOME_TITLE + '</title><meta property="og:title" content="' + HOME_TITLE + '">'
      + '<meta property="og:description" content="' + HOME_DESCRIPTION + '">'
      + '<meta property="og:url" content="' + canonicalUrl + '">'
      + '<meta property="og:image" content="' + imageUrl + '"></head><body><a href="/">محكمة الشلة</a></body></html>';
    res.statusCode = 502;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end(fallback);
    console.error('case preview could not load the static app', error && error.message ? error.message : 'unknown error');
    return;
  }

  if (id) {
    try {
      row = await getCase(id);
      if (row) {
        try { votes = await getVotes(id); }
        catch (_) { votes = []; }
      }
    } catch (error) {
      console.error('case preview data lookup failed', error && error.message ? error.message : 'unknown error');
    }
  }
  const meta = caseMetadata(row, votes);
  html = applyMetadata(html, meta, canonicalUrl, imageUrl);
  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=300');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(html);
};
