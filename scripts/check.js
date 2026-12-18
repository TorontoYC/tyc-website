#!/usr/bin/env node
// TYC site checks. Runs on every push and pull request (.github/workflows/check.yml).
// Run locally from the repo root: node scripts/check.js
// Exits 1 and lists every failure if any rule is broken.
//
// These are the hard rules from the TYC Project Instructions. They live here so a
// machine checks them on every change, instead of relying on whoever made the change
// to remember them.

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ORG_ID = 'https://torontoyachtclub.ca/#organization';
const NAV_ITEMS = 8;
const TEXT_EXT = new Set(['.html', '.css', '.js', '.json', '.txt', '.xml', '.md', '.yml', '.yaml', '.svg', '.webmanifest']);

const failures = [];
const fail = (file, msg) => failures.push(`${file}: ${msg}`);

const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean);
const fileSet = new Set(files);
const textFiles = files.filter(f => TEXT_EXT.has(path.extname(f).toLowerCase()) && f !== 'package-lock.json');
const htmlFiles = files.filter(f => f.toLowerCase().endsWith('.html'));

const lineOf = (text, index) => text.slice(0, index).split('\n').length;
const stripComments = html => html.replace(/<!--[\s\S]*?-->/g, m => m.replace(/[^\n]/g, ' '));

// Redirect sources count as live URLs for the internal link check.
let redirectSources = new Set();
try {
  const vercel = JSON.parse(fs.readFileSync('vercel.json', 'utf8'));
  redirectSources = new Set((vercel.redirects || []).map(r => r.source));
} catch (e) {
  fail('vercel.json', `does not parse as JSON (${e.message})`);
}

// 1. No em-dashes anywhere (TYC writing rule). Also catches the HTML entity forms.
const EMDASH = /\u2014|&mdash;|&#8212;|&#x2014;/gi;
for (const file of textFiles) {
  if (file === 'scripts/check.js') continue;
  const text = fs.readFileSync(file, 'utf8');
  for (const m of text.matchAll(EMDASH)) fail(file, `line ${lineOf(text, m.index)}: em-dash (use a colon, period, comma or parens)`);
}

// 2. Formsubmit was retired in June 2026 (blacklisted) and must never come back.
for (const file of textFiles) {
  if (file === 'scripts/check.js') continue;
  const text = fs.readFileSync(file, 'utf8');
  for (const m of text.matchAll(/formsubmit/gi)) fail(file, `line ${lineOf(text, m.index)}: Formsubmit reference (forms post to /api/send)`);
}

function resolves(urlPath) {
  let p = decodeURIComponent(urlPath.split(/[?#]/)[0]);
  if (p === '' || p === '/') return fileSet.has('index.html');
  if (redirectSources.has(p) || redirectSources.has(p.replace(/\/$/, ''))) return true;
  if (/^\/api\//.test(p)) return fileSet.has(p.slice(1) + '.js') || fileSet.has(p.slice(1) + '.ts') || fileSet.has(p.slice(1) + '.mjs');
  p = p.replace(/^\//, '').replace(/\/$/, '');
  return fileSet.has(p) || fileSet.has(p + '.html') || fileSet.has(p + '/index.html');
}

for (const file of htmlFiles) {
  const raw = fs.readFileSync(file, 'utf8');
  const html = stripComments(raw);

  // 3. Every JSON-LD block parses, and any TYC organization @id is the exact homepage one.
  for (const m of html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    const line = lineOf(html, m.index);
    try {
      JSON.parse(m[1]);
    } catch (e) {
      fail(file, `line ${line}: JSON-LD block does not parse (${e.message})`);
    }
    for (const id of m[1].matchAll(/"@id"\s*:\s*"([^"]*#org[^"]*)"/gi)) {
      if (id[1] !== ORG_ID) fail(file, `line ${line}: organization @id is "${id[1]}", must be "${ORG_ID}"`);
    }
  }

  // 4. Every form posts to /api/send.
  for (const m of html.matchAll(/<form\b[^>]*>/gi)) {
    const action = (m[0].match(/\baction\s*=\s*["']([^"']*)["']/i) || [])[1];
    if (action !== '/api/send') fail(file, `line ${lineOf(html, m.index)}: form action is "${action ?? '(none)'}", must be "/api/send"`);
  }

  // 5. The main nav has exactly 8 items (paid landing pages have no nav and are skipped).
  for (const m of html.matchAll(/<ul\b[^>]*class=["'][^"']*\bnav-list\b[^"']*["'][^>]*>([\s\S]*?)<\/ul>/gi)) {
    const count = (m[1].match(/<li\b/gi) || []).length;
    if (count !== NAV_ITEMS) fail(file, `line ${lineOf(html, m.index)}: main nav has ${count} items, must be ${NAV_ITEMS}`);
  }

  // 6. No internal links or assets that point at files that don't exist.
  for (const m of html.matchAll(/\b(?:href|src)\s*=\s*["']([^"']+)["']/gi)) {
    let url = m[1].trim();
    url = url.replace(/^https?:\/\/(?:www\.)?torontoyachtclub\.ca(?=\/|$)/i, '') || '/';
    if (!url.startsWith('/') || url.startsWith('//')) continue;
    if (!resolves(url)) fail(file, `line ${lineOf(html, m.index)}: link to ${m[1]} goes nowhere`);
  }
}

if (failures.length) {
  console.error(`TYC checks: ${failures.length} problem(s)\n`);
  for (const f of failures) console.error(`  ${f}`);
  process.exit(1);
}
console.log(`TYC checks passed: ${textFiles.length} text files, ${htmlFiles.length} HTML pages.`);
