'use strict';

const API_URL = 'https://wehjuasiqbesrnnvlbjx.supabase.co/rest/v1';
const PUBLIC_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndlaGp1YXNpcWJlc3JubnZsYmp4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTg1OTM2NDMsImV4cCI6MjExNDE2OTY0M30.-bc7hfHgyWZ0LsP2eIqAhrJOZa1fVbXqGEBPWUoxpYg';

const HOME_TITLE = 'قضية — محكمة الشلة';
const HOME_DESCRIPTION = 'في شلتك واحد لازم يتحاكم. اكتب تهمة على صاحبك، ابعت اللينك، والشلة تصوّت، والحكم بيطلع كارت.';
const OPEN_DESCRIPTION = 'الشلة بتصوّت دلوقتي — مذنب ولا بريء؟';

async function jsonFetch(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const response = await fetch(url, {
      headers: { apikey: PUBLIC_ANON_KEY, Authorization: 'Bearer ' + PUBLIC_ANON_KEY },
      signal: controller.signal,
    });
    if (!response.ok) throw new Error('Supabase returned ' + response.status);
    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}

async function getCase(id) {
  if (!id) return null;
  const url = new URL(API_URL + '/cases');
  url.searchParams.set('id', 'eq.' + id);
  url.searchParams.set('select', 'id,accused,accused_name,charge,penalty,status,closes_at,created_at');
  const rows = await jsonFetch(url.toString());
  return Array.isArray(rows) ? (rows[0] || null) : null;
}

async function getVotes(id) {
  const url = new URL(API_URL + '/votes');
  url.searchParams.set('case_id', 'eq.' + id);
  url.searchParams.set('select', 'vote');
  return await jsonFetch(url.toString());
}

function tally(votes) {
  let guilty = 0;
  let innocent = 0;
  (Array.isArray(votes) ? votes : []).forEach((row) => {
    if (row.vote === 'guilty') guilty++;
    else if (row.vote === 'innocent') innocent++;
  });
  return { guilty, innocent, total: guilty + innocent };
}

function isClosed(row, voteCount) {
  if (!row) return false;
  if (row.status && row.status !== 'live') return true;
  if (voteCount >= 5) return true;
  const closeAt = row.closes_at ? Date.parse(row.closes_at) : 0;
  return Number.isFinite(closeAt) && closeAt > 0 && Date.now() >= closeAt;
}

function caseMetadata(row, votes) {
  if (!row) return { title: HOME_TITLE, description: HOME_DESCRIPTION };
  const accused = String(row.accused || row.accused_name || 'المتهم').trim().slice(0, 50);
  const charge = String(row.charge || 'قضية على صاحبك').trim().slice(0, 130);
  const penalty = String(row.penalty || '').trim().slice(0, 70);
  const title = 'قضية على ' + accused + ': ' + charge;
  const t = tally(votes);
  const closed = isClosed(row, t.total);

  if (!closed) {
    const proposal = penalty ? ' والعقوبة اللي المحكمة شايفاها ' + penalty + '.' : '';
    return { title, description: OPEN_DESCRIPTION + proposal + ' ادخل قول رأيك قبل ما الحكم يطلع.' };
  }

  if (!closed) {
    const proposal = penalty ? ' والعقوبة اللي المحكمة شايفاها ' + penalty + '.' : '';
    return { title, description: OPEN_DESCRIPTION + proposal + ' ادخل قول رأيك قبل ما الحكم يطلع.' };
  }

  let verdict = 'الملف اتقفل';
  if (t.total > 0 && t.guilty > t.innocent) verdict = 'مذنب';
  else if (t.total > 0 && t.innocent > t.guilty) verdict = 'بريء';
  else if (t.total > 0) verdict = 'تعادل';
  const closedTitle = t.total > 0
    ? accused + ' — الشلة حكمت: ' + verdict
    : accused + ' — الملف اتقفل';
  return {
    title: closedTitle,
    description: t.total > 0
      ? 'شوف الحكم، واعمل قضية على صاحبك.'
      : 'الملف اتقفل — مفيش أدلة كافية. اعمل قضية على صاحبك.'
  };
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[ch]));
}

function setMeta(html, property, content) {
  const tag = '<meta property="' + property + '" content="' + escapeHtml(content) + '">';
  const pattern = new RegExp('<meta\\s+property="' + property + '"[^>]*>', 'i');
  if (pattern.test(html)) return html.replace(pattern, tag);
  return html.replace('</head>', tag + '\n</head>');
}

function setNameMeta(html, name, content) {
  const tag = '<meta name="' + name + '" content="' + escapeHtml(content) + '">';
  const pattern = new RegExp('<meta\\s+name="' + name + '"[^>]*>', 'i');
  if (pattern.test(html)) return html.replace(pattern, tag);
  return html.replace('</head>', tag + '\n</head>');
}

function applyMetadata(html, meta, canonicalUrl, imageUrl) {
  html = html.replace(/<title>[\s\S]*?<\/title>/i, '<title>' + escapeHtml(meta.title) + '</title>');
  html = setNameMeta(html, 'description', meta.description);
  html = setMeta(html, 'og:title', meta.title);
  html = setMeta(html, 'og:description', meta.description);
  html = setMeta(html, 'og:url', canonicalUrl);
  html = setMeta(html, 'og:image', imageUrl);
  html = setMeta(html, 'og:site_name', HOME_TITLE);
  html = setMeta(html, 'og:image:width', '1200');
  html = setMeta(html, 'og:image:height', '630');
  html = setNameMeta(html, 'twitter:card', 'summary_large_image');
  html = setNameMeta(html, 'twitter:title', meta.title);
  html = setNameMeta(html, 'twitter:description', meta.description);
  html = setNameMeta(html, 'twitter:image', imageUrl);
  html = setNameMeta(html, 'twitter:img:src', imageUrl);
  return html;
}

module.exports = { getCase, getVotes, tally, isClosed, caseMetadata, applyMetadata, HOME_TITLE, HOME_DESCRIPTION };

