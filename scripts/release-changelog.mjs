#!/usr/bin/env node
/**
 * Zero-hardcoding SemVer tag calculator, CHANGELOG.md promoter, and GitHub Release notes builder.
 *
 * Modes:
 *   --plan [--notes-out FILE]                 Compute next tag/version dynamically & emit GITHUB_OUTPUT
 *   --apply [--notes-out FILE] [--apk FILE]   Update CHANGELOG.md + package.json & write release notes
 *   --dry-run                                 Preview computed version & release notes without writing
 */

import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const CHANGELOG_PATH = path.join(ROOT, 'CHANGELOG.md');
const PKG_PATH = path.join(ROOT, 'package.json');

function getArgValue(flag) {
  const idx = process.argv.indexOf(flag);
  return idx !== -1 && idx + 1 < process.argv.length ? process.argv[idx + 1] : null;
}

const MODE_PLAN = process.argv.includes('--plan');
const MODE_APPLY = process.argv.includes('--apply');
const MODE_DRY_RUN = process.argv.includes('--dry-run') || (!MODE_PLAN && !MODE_APPLY);
const NOTES_OUT = getArgValue('--notes-out');
const APK_PATH = getArgValue('--apk');

function git(args, allowFail = false) {
  try {
    return execFileSync('git', args, {
      cwd: ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
  } catch (err) {
    if (allowFail) return '';
    throw err;
  }
}

function resolveRepoSlug() {
  if (process.env.GITHUB_REPOSITORY) return process.env.GITHUB_REPOSITORY.trim();
  const remote = git(['remote', 'get-url', 'origin'], true);
  const match = remote.match(/github\.com[:/]([^/]+\/[^/.]+?)(?:\.git)?$/i);
  return match ? match[1] : '';
}

function resolveAppName() {
  const capPath = path.join(ROOT, 'capacitor.config.ts');
  if (fs.existsSync(capPath)) {
    const raw = fs.readFileSync(capPath, 'utf8');
    const m = raw.match(/appName\s*:\s*['"]([^'"]+)['"]/);
    if (m?.[1]) return m[1];
  }
  try {
    const pkg = JSON.parse(fs.readFileSync(PKG_PATH, 'utf8'));
    if (pkg.name) return String(pkg.name);
  } catch {
    // ignore
  }
  return 'App';
}

const VERSION_TAG_RE = /^v\d+\.\d+\.\d+(?:[-.]?[a-zA-Z0-9]+)*$/;
const VERSION_VALUE_RE = /^\d+\.\d+\.\d+(?:[-.]?[a-zA-Z0-9]+)*$/;

function getSemverTags() {
  const out = git(['tag', '--list', '--sort=-v:refname'], true);
  if (!out) return [];
  return out
    .split(/\r?\n/)
    .map((t) => t.trim())
    .filter((t) => VERSION_TAG_RE.test(t));
}

function getHeadSemverTag() {
  const out = git(['tag', '--points-at', 'HEAD', '--sort=-v:refname'], true);
  if (!out) return '';
  return (
    out
      .split(/\r?\n/)
      .map((t) => t.trim())
      .find((t) => VERSION_TAG_RE.test(t)) || ''
  );
}

function readPackageVersion() {
  try {
    const pkg = JSON.parse(fs.readFileSync(PKG_PATH, 'utf8'));
    const v = String(pkg.version || '').trim().replace(/^v/, '');
    if (v && v !== '0.0.0' && VERSION_VALUE_RE.test(v)) {
      return v;
    }
  } catch {
    // ignore
  }
  return '';
}

/**
 * Parses commits since `previousTag` (or full history if first release).
 */
function collectCommits(previousTag) {
  const range = previousTag ? `${previousTag}..HEAD` : 'HEAD';
  const SEP_RECORD = '\u001e';
  const SEP_FIELD = '\u001f';
  const raw = git(
    ['log', range, `--pretty=format:%H${SEP_FIELD}%h${SEP_FIELD}%s${SEP_FIELD}%b${SEP_RECORD}`],
    true
  );
  if (!raw) return [];

  return raw
    .split(SEP_RECORD)
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((chunk) => {
      const [hash = '', shortHash = '', subject = '', body = ''] = chunk.split(SEP_FIELD);
      return { hash, shortHash, subject: subject.trim(), body: body.trim() };
    })
    .filter(
      (c) =>
        c.subject &&
        !/^chore\(release\):/i.test(c.subject) &&
        !/\[skip ci\]/i.test(c.subject) &&
        !/^Merge (branch|pull request)/i.test(c.subject)
    );
}

const CATEGORY_ORDER = [
  'Breaking Changes',
  'Added',
  'Fixed',
  'Security',
  'Performance',
  'Changed',
  'Documentation',
  'CI & Maintenance',
];

function classifyCommits(commits, repoSlug) {
  const sections = Object.fromEntries(CATEGORY_ORDER.map((k) => [k, []]));
  let hasBreaking = false;
  let hasFeature = false;

  for (const c of commits) {
    const conv = c.subject.match(/^([a-zA-Z]+)(?:\(([^)]+)\))?(!)?:\s*(.+)$/);
    const type = conv ? conv[1].toLowerCase() : '';
    const scope = conv?.[2] ? `**${conv[2]}**: ` : '';
    const bang = Boolean(conv?.[3]);
    const desc = (conv ? conv[4] : c.subject).trim();
    const breakingInBody = /BREAKING CHANGE:/i.test(c.body);
    const shortRef = repoSlug
      ? `([${c.shortHash}](https://github.com/${repoSlug}/commit/${c.hash}))`
      : `(${c.shortHash})`;
    const line = `- ${scope}${desc} ${shortRef}`;

    if (bang || breakingInBody) {
      hasBreaking = true;
      sections['Breaking Changes'].push(line);
      continue;
    }

    switch (type) {
      case 'feat':
        hasFeature = true;
        sections['Added'].push(line);
        break;
      case 'fix':
        sections['Fixed'].push(line);
        break;
      case 'security':
      case 'sec':
        sections['Security'].push(line);
        break;
      case 'perf':
        sections['Performance'].push(line);
        break;
      case 'docs':
        sections['Documentation'].push(line);
        break;
      case 'ci':
      case 'chore':
      case 'test':
      case 'build':
        sections['CI & Maintenance'].push(line);
        break;
      default:
        sections['Changed'].push(line);
        break;
    }
  }

  return { sections, hasBreaking, hasFeature };
}

/**
 * Extracts curated entries from a specific CHANGELOG.md heading (e.g. `Unreleased` or `v1.2.0`).
 */
function parseChangelogSection(sectionLabel) {
  if (!fs.existsSync(CHANGELOG_PATH)) {
    return { sections: {}, hasContent: false, raw: '' };
  }
  const raw = fs.readFileSync(CHANGELOG_PATH, 'utf8');
  const escaped = sectionLabel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = raw.match(
    new RegExp(`## \\[${escaped}\\][^\\n]*\\n([\\s\\S]*?)(?=\\n## \\[|\\n\\[[^\\]]+\\]:|$)`)
  );
  if (!match) return { sections: {}, hasContent: false, raw };

  const body = match[1];
  const sections = {};
  let currentHeading = 'Changed';
  let hasContent = false;

  for (const line of body.split(/\r?\n/)) {
    const h = line.match(/^###\s+(.+)$/);
    if (h) {
      currentHeading = h[1].trim();
      if (!sections[currentHeading]) sections[currentHeading] = [];
      continue;
    }
    const bullet = line.match(/^\s*[-*]\s+(.+)$/);
    if (bullet && bullet[1].trim()) {
      if (!sections[currentHeading]) sections[currentHeading] = [];
      sections[currentHeading].push(`- ${bullet[1].trim()}`);
      hasContent = true;
    }
  }

  return { sections, hasContent, raw };
}

function parseUnreleasedChangelog() {
  return parseChangelogSection('Unreleased');
}

function normalizeEntryKey(line) {
  return line
    .replace(/\(\[[0-9a-f]{7,}\]\([^)]+\)\)/gi, '')
    .replace(/\([0-9a-f]{7,}\)/gi, '')
    .replace(/[*_`]/g, '')
    .replace(/^-\s*/, '')
    .trim()
    .toLowerCase();
}

function mergeChangelogSections(unreleasedSections, commitSections) {
  const merged = {};
  const seen = new Set();

  const allKeys = Array.from(
    new Set([...CATEGORY_ORDER, ...Object.keys(unreleasedSections), ...Object.keys(commitSections)])
  );

  for (const key of allKeys) {
    const out = [];
    for (const item of unreleasedSections[key] || []) {
      const norm = normalizeEntryKey(item);
      if (norm && !seen.has(norm)) {
        seen.add(norm);
        out.push(item);
      }
    }
    for (const item of commitSections[key] || []) {
      const norm = normalizeEntryKey(item);
      if (norm && !seen.has(norm)) {
        seen.add(norm);
        out.push(item);
      }
    }
    if (out.length > 0) {
      merged[key] = out;
    }
  }

  return merged;
}

function formatSectionsMarkdown(sections) {
  const blocks = [];
  for (const [heading, items] of Object.entries(sections)) {
    if (!items || items.length === 0) continue;
    blocks.push(`### ${heading}\n\n${items.join('\n')}`);
  }
  return blocks.join('\n\n') || '### Changed\n\n- Maintenance and build updates.';
}

function computeNextVersion({
  headTag,
  latestTag,
  allTags = [],
  releaseType,
  hasBreaking,
  hasFeature,
  unreleasedSections,
}) {
  if (headTag) {
    return {
      tag: headTag,
      version: headTag.replace(/^v/, ''),
      alreadyTagged: true,
      bump: 'existing',
    };
  }

  const pkgVersion = readPackageVersion();

  if (!latestTag) {
    const baseVersion = pkgVersion || '1.0.0';
    return {
      tag: `v${baseVersion}`,
      version: baseVersion,
      alreadyTagged: false,
      bump: 'initial',
    };
  }

  let bump = (releaseType || 'auto').toLowerCase();

  // Honor an explicit new version set in package.json (e.g. 1.1.1e1 or 2.0.0) if untagged
  if (
    bump === 'auto' &&
    pkgVersion &&
    pkgVersion !== latestTag.replace(/^v/, '') &&
    !allTags.includes(`v${pkgVersion}`)
  ) {
    return {
      tag: `v${pkgVersion}`,
      version: pkgVersion,
      alreadyTagged: false,
      bump: 'package',
    };
  }

  if (bump === 'auto') {
    const unreleasedBreaking = (unreleasedSections['Breaking Changes'] || []).length > 0;
    const unreleasedAdded = (unreleasedSections['Added'] || []).length > 0;
    if (hasBreaking || unreleasedBreaking) bump = 'major';
    else if (hasFeature || unreleasedAdded) bump = 'minor';
    else bump = 'patch';
  }

  const [maj, min, pat] = latestTag
    .replace(/^v/, '')
    .split('.')
    .map((n) => Number.parseInt(n, 10) || 0);

  let next = [maj, min, pat + 1];
  if (bump === 'major') next = [maj + 1, 0, 0];
  else if (bump === 'minor') next = [maj, min + 1, 0];

  const version = next.join('.');
  return {
    tag: `v${version}`,
    version,
    alreadyTagged: false,
    bump,
  };
}

function updateChangelogFile({ tag, previousTag, dateIso, sectionBody, repoSlug }) {
  const header = `# Changelog

All notable changes to this project are automatically documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]
`;

  let content = fs.existsSync(CHANGELOG_PATH)
    ? fs.readFileSync(CHANGELOG_PATH, 'utf8')
    : header;

  // Avoid duplicating an existing release section for the same tag
  const escapedTag = tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (new RegExp(`^## \\[${escapedTag}\\]`, 'm').test(content)) {
    return;
  }

  // Strip bottom link reference definitions so we can rebuild them cleanly
  const linkLines = [];
  const existingLinks = new Map();
  content = content
    .split(/\r?\n/)
    .filter((line) => {
      const m = line.match(/^\[([^\]]+)\]:\s*(\S+)\s*$/);
      if (m) {
        existingLinks.set(m[1], m[2]);
        return false;
      }
      return true;
    })
    .join('\n')
    .trimEnd();

  const newReleaseBlock = `## [${tag}] - ${dateIso}\n\n${sectionBody}`;

  if (/## \[Unreleased\]/.test(content)) {
    content = content.replace(
      /## \[Unreleased\][^\n]*\n[\s\S]*?(?=\n## \[|$)/,
      `## [Unreleased]\n\n${newReleaseBlock}\n`
    );
  } else {
    content = `${header}\n${newReleaseBlock}\n\n${content}`;
  }

  if (repoSlug) {
    const base = `https://github.com/${repoSlug}`;
    existingLinks.set('Unreleased', `${base}/compare/${tag}...HEAD`);
    existingLinks.set(
      tag,
      previousTag ? `${base}/compare/${previousTag}...${tag}` : `${base}/releases/tag/${tag}`
    );

    const orderedKeys = [
      'Unreleased',
      tag,
      ...Array.from(existingLinks.keys()).filter((k) => k !== 'Unreleased' && k !== tag),
    ];
    for (const k of orderedKeys) {
      linkLines.push(`[${k}]: ${existingLinks.get(k)}`);
    }
  }

  const finalDoc = `${content.trimEnd()}\n\n${linkLines.join('\n')}\n`;
  fs.writeFileSync(CHANGELOG_PATH, finalDoc);
}

function updatePackageVersion(version) {
  if (!fs.existsSync(PKG_PATH)) return;
  const pkg = JSON.parse(fs.readFileSync(PKG_PATH, 'utf8'));
  if (pkg.version !== version) {
    pkg.version = version;
    fs.writeFileSync(PKG_PATH, `${JSON.stringify(pkg, null, 2)}\n`);
  }
}

function buildReleaseNotes({ appName, tag, previousTag, dateIso, sectionBody, repoSlug, apkPath }) {
  const lines = [`## ${appName} ${tag} (${dateIso})`, '', sectionBody];

  if (apkPath && fs.existsSync(apkPath)) {
    const apkBuf = fs.readFileSync(apkPath);
    const sha256 = crypto.createHash('sha256').update(apkBuf).digest('hex');
    const sizeMb = (apkBuf.length / (1024 * 1024)).toFixed(2);
    const apkFileName = path.basename(apkPath);
    lines.push(
      '',
      '### Android APK',
      '',
      `- **Package**: \`${apkFileName}\` (${sizeMb} MB)`,
      `- **SHA-256**: \`${sha256}\``
    );
  }

  if (repoSlug) {
    const compareUrl = previousTag
      ? `https://github.com/${repoSlug}/compare/${previousTag}...${tag}`
      : `https://github.com/${repoSlug}/commits/${tag}`;
    lines.push(
      '',
      `**Full Changelog**: ${compareUrl}`
    );
  }

  return `${lines.join('\n')}\n`;
}

function appendGithubOutput(pairs) {
  const outPath = process.env.GITHUB_OUTPUT;
  if (!outPath) return;
  const lines = Object.entries(pairs).map(([k, v]) => `${k}=${v ?? ''}`);
  fs.appendFileSync(outPath, `${lines.join('\n')}\n`);
}

/* -------------------------------------------------------------------------- */
/* Main Execution                                                             */
/* -------------------------------------------------------------------------- */

const repoSlug = resolveRepoSlug();
const appName = resolveAppName();
const semverTags = getSemverTags();
const headTag = getHeadSemverTag();
const latestTag = headTag
  ? semverTags.find((t) => t !== headTag) || ''
  : semverTags[0] || '';

const commits = collectCommits(latestTag);
const { sections: commitSections, hasBreaking, hasFeature } = classifyCommits(commits, repoSlug);
const unreleased = parseUnreleasedChangelog();

const { tag, version, alreadyTagged, bump } = computeNextVersion({
  headTag,
  latestTag,
  allTags: semverTags,
  releaseType: process.env.RELEASE_TYPE || 'auto',
  hasBreaking,
  hasFeature,
  unreleasedSections: unreleased.sections,
});

const curatedSource = unreleased.hasContent ? unreleased : parseChangelogSection(tag);
const mergedSections = mergeChangelogSections(curatedSource.sections, commitSections);

const dateIso = new Date().toISOString().slice(0, 10);
const sectionBody = formatSectionsMarkdown(mergedSections);
const releaseNotes = buildReleaseNotes({
  appName,
  tag,
  previousTag: latestTag,
  dateIso,
  sectionBody,
  repoSlug,
  apkPath: APK_PATH,
});

appendGithubOutput({
  tag,
  version,
  previous_tag: latestTag,
  already_tagged: String(alreadyTagged),
  bump,
  app_name: appName,
  repo_slug: repoSlug,
});

if (MODE_APPLY && !alreadyTagged) {
  updateChangelogFile({
    tag,
    previousTag: latestTag,
    dateIso,
    sectionBody,
    repoSlug,
  });
  updatePackageVersion(version);
  console.log(`✓ Updated CHANGELOG.md and package.json for ${tag}`);
}

if (NOTES_OUT) {
  fs.writeFileSync(NOTES_OUT, releaseNotes);
  console.log(`✓ Wrote release notes to ${NOTES_OUT}`);
}

console.log(
  `Release plan: app=${appName} tag=${tag} previous=${latestTag || 'none'} bump=${bump} already_tagged=${alreadyTagged} commits=${commits.length}`
);

if (MODE_DRY_RUN) {
  console.log('\n--- Generated Release Notes Preview ---\n');
  console.log(releaseNotes);
}
