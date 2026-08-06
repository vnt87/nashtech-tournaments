import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourceDirs = ['src', 'shared', 'functions', 'tests'];
const files = [];

function collect(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const filePath = path.join(dir, entry.name);
    if (entry.isDirectory()) collect(filePath);
    else if (/\.(ts|tsx|js|jsx|mjs)$/.test(entry.name)) files.push(filePath);
  }
}

for (const dir of sourceDirs) collect(path.join(rootDir, dir));

const violations = [];
for (const file of files) {
  const content = fs.readFileSync(file, 'utf8');
  if (/from\s+['"][^'"]*(?:bill|src\/types|src\/components\/pages)[^'"]*['"]/.test(content)) {
    violations.push(path.relative(rootDir, file));
  }
}

if (violations.length) {
  console.error('Import boundary violations found:');
  for (const violation of violations) console.error(`  - ${violation}`);
  process.exit(1);
}

console.log('Import boundary check passed!');
