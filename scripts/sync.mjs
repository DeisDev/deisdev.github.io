import { readFile, writeFile, rename } from 'node:fs/promises';
import { fetchStats } from '../src/github.mjs';

const source = JSON.parse(await readFile(new URL('../data/source.json', import.meta.url), 'utf8'));
const { githubUsername } = source;
const snapshot = await fetchStats(githubUsername, {
  'User-Agent': 'DeisDevSite (https://github.com/DeisDev)',
  ...(process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}),
});

// Keep the last valid snapshot intact if any source or validation fails.
const path = new URL('../data/stats.json', import.meta.url);
const temporary = new URL('../data/stats.json.tmp', import.meta.url);
await writeFile(temporary, JSON.stringify(snapshot, null, 2) + '\n');
await rename(temporary, path);
console.log('Updated public GitHub statistics and activity.');
