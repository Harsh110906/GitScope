// Preview pages for link crawlers, preview images and README badges for shared results.
// Scores are always computed here, never taken from the link, so they cannot be faked.
import { ImageResponse } from '@vercel/og';
import { fetchFromGithub } from './_upstream.js';
import { setGithubTransport } from '../src/services/githubService.js';
import { loadShareCard, parseShareTarget } from '../src/services/shareCard.js';

setGithubTransport(fetchFromGithub);

const SITE_NAME = 'GitScope';
const pick = (score, colors) => colors[score >= 85 ? 0 : score >= 70 ? 1 : score >= 50 ? 2 : 3];
const color = (score) => pick(score, ['#3fb950', '#58a6ff', '#d29922', '#f85149']);
// Darker shades, readable behind white badge text
const badgeColor = (score) => pick(score, ['#238636', '#1f6feb', '#9e6a03', '#da3633']);
const escapeHtml = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const el = (style, ...children) => ({ type: 'div', props: { style: { display: 'flex', ...style }, children } });

function cardImage(card) {
  const bars = card.axes.map(({ label, value }) =>
    el({ alignItems: 'center', fontSize: 26, color: '#8b949e' },
      el({ width: 250 }, label),
      el({ width: 330, height: 14, borderRadius: 7, background: '#21262d' },
        el({ width: Math.round(3.3 * value), height: 14, borderRadius: 7, background: color(value) })),
      el({ marginLeft: 20, color: '#e6edf3' }, String(value))));

  return el({ boxSizing: 'border-box', width: '100%', height: '100%', flexDirection: 'column', justifyContent: 'space-between', padding: 64, background: '#0d1117', color: '#e6edf3' },
    el({ alignItems: 'center' },
      ...(card.avatar ? [{ type: 'img', props: { src: card.avatar, width: 88, height: 88, style: { borderRadius: 44, marginRight: 28 } } }] : []),
      el({ flexDirection: 'column' },
        el({ fontSize: 26, color: '#8b949e' }, card.kind === 'user' ? 'GitHub profile score' : 'GitHub repository score'),
        el({ fontSize: card.name.length > 32 ? 36 : 52, fontWeight: 700 }, card.name))),
    el({ alignItems: 'center', justifyContent: 'space-between' },
      el({ alignItems: 'flex-end' },
        el({ fontSize: 190, lineHeight: 1, color: color(card.score) }, String(card.score)),
        el({ fontSize: 48, color: '#8b949e', marginBottom: 18 }, '/100')),
      el({ flexDirection: 'column', gap: 16 }, ...bars)),
    el({ justifyContent: 'space-between', fontSize: 26, color: '#8b949e' },
      el({ color: '#58a6ff' }, SITE_NAME),
      el({}, card.kind === 'user' ? 'Check your own profile' : 'Check any repository')));
}

const defaultImage = () =>
  el({ boxSizing: 'border-box', width: '100%', height: '100%', flexDirection: 'column', justifyContent: 'center', padding: 80, background: '#0d1117', color: '#e6edf3' },
    el({ fontSize: 40, color: '#58a6ff' }, SITE_NAME),
    el({ fontSize: 68, marginTop: 24 }, 'See what your GitHub looks like to a visitor'),
    el({ fontSize: 34, marginTop: 28, color: '#8b949e' }, 'Scores and fixes for any public profile or repository'));

function badgeSvg(value, fill) {
  const left = 62;
  const right = value.length * 7 + 16;
  const width = left + right;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="20" role="img" aria-label="GitScope: ${value}">`
    + `<title>GitScope: ${value}</title><clipPath id="r"><rect width="${width}" height="20" rx="3"/></clipPath>`
    + `<g clip-path="url(#r)"><rect width="${left}" height="20" fill="#30363d"/><rect x="${left}" width="${right}" height="20" fill="${fill}"/></g>`
    + `<g fill="#fff" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="11">`
    + `<text x="${left / 2}" y="14">GitScope</text><text x="${left + right / 2}" y="14">${value}</text></g></svg>`;
}

function crawlerPage(origin, target) {
  const page = origin + target.path;
  const image = `${origin}/api/share?format=png&${target.query}`;
  const title = `${target.name} on ${SITE_NAME}`;
  const description = target.kind === 'user'
    ? `See how @${target.name}'s GitHub profile scores, and what to improve.`
    : `See how ${target.name} scores on docs, tests, maintenance and security.`;
  const og = { 'og:type': 'website', 'og:site_name': SITE_NAME, 'og:title': title, 'og:description': description, 'og:url': page, 'og:image': image, 'og:image:width': '1200', 'og:image:height': '630' };
  const twitter = { 'twitter:card': 'summary_large_image', 'twitter:title': title, 'twitter:description': description, 'twitter:image': image };
  const tags = (attr, map) => Object.entries(map).map(([k, v]) => `<meta ${attr}="${k}" content="${escapeHtml(v)}">`).join('');
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>`
    + `<meta name="description" content="${escapeHtml(description)}">${tags('property', og)}${tags('name', twitter)}`
    + `</head><body><a href="${escapeHtml(page)}">${escapeHtml(title)}</a></body></html>`;
}

export default async function handler(req, res) {
  const send = (status, type, body, maxAge) => {
    res.statusCode = status;
    res.setHeader('Content-Type', type);
    res.setHeader('Cache-Control', maxAge ? `public, max-age=${Math.min(maxAge, 3600)}, s-maxage=${maxAge}, stale-while-revalidate=86400` : 'no-store');
    res.end(body);
  };
  const sendPng = async (element, maxAge) => {
    const image = new ImageResponse(element, { width: 1200, height: 630 });
    send(200, 'image/png', Buffer.from(await image.arrayBuffer()), maxAge);
  };

  const params = new URL(req.url, 'http://localhost').searchParams;
  const format = params.get('format');
  const target = parseShareTarget(params.get('u'), params.get('r'));

  if (format === 'html') {
    if (!target) return send(404, 'text/plain; charset=utf-8', 'Not found');
    const host = req.headers['x-forwarded-host'] || req.headers.host;
    return send(200, 'text/html; charset=utf-8', crawlerPage(`https://${host}`, target), 3600);
  }
  if (format !== 'png' && format !== 'svg') return send(400, 'text/plain; charset=utf-8', 'Unsupported format');

  let card = null;
  let failed = false;
  try {
    if (target) card = await loadShareCard(target);
  } catch (error) {
    console.error('Could not score shared result:', error);
    failed = true;
  }
  // Keep failures out of long-lived caches so the next request can succeed.
  const maxAge = failed ? 60 : 3600;

  if (format === 'svg') {
    const value = card ? `${card.score}/100` : failed ? 'unavailable' : 'not found';
    return send(200, 'image/svg+xml; charset=utf-8', badgeSvg(value, card ? badgeColor(card.score) : '#6e7681'), maxAge);
  }
  return sendPng(card ? cardImage(card) : defaultImage(), maxAge);
}
