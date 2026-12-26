#!/usr/bin/env node
// Fails unless every *.html page carries exactly one Plan B credit link.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const HREF = 'https://planb-business.com/';
const TEXT = 'נבנה על ידי Plan B';
const root = process.argv[2] ?? fileURLToPath(new URL('..', import.meta.url));

const pages = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  if (e.name === '.git' || e.name === 'node_modules') return [];
  const path = join(dir, e.name);
  if (e.isDirectory()) return pages(path);
  return e.name.toLowerCase().endsWith('.html') ? [path] : [];
});

const attr = (attrs, name) =>
  attrs.match(new RegExp(`(?:^|\\s)${name}\\s*=\\s*(["'])(.*?)\\1`, 'is'))?.[2];

const found = pages(root).sort();
let failed = 0;
for (const page of found) {
  // Links inside comments, scripts and styles are not on the page.
  const html = readFileSync(page, 'utf8')
    .replace(/<!--[\s\S]*?-->|<(script|style)\b[\s\S]*?<\/\1\s*>/gi, '');
  const links = [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi)]
    .filter(([, attrs]) => attr(attrs, 'href') === HREF);
  const problems = [];
  if (links.length !== 1) {
    problems.push(`${links.length} links to ${HREF}, expected 1`);
  } else {
    const [, attrs, inner] = links[0];
    if (inner.replace(/<[^>]*>/g, '').trim() !== TEXT) problems.push(`link text is not «${TEXT}»`);
    if (attr(attrs, 'target') !== '_blank') problems.push('missing target="_blank"');
    if (!attr(attrs, 'rel')?.split(/\s+/).includes('noopener')) problems.push('missing rel="noopener"');
  }
  if (problems.length) failed++;
  console.log(`${problems.length ? 'FAIL' : 'ok  '} ${relative(root, page)}${problems.length ? `: ${problems.join('; ')}` : ''}`);
}
console.log(`${found.length} pages, ${failed} failing`);
process.exit(failed || !found.length ? 1 : 0);
