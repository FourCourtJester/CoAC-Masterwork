/**
 * Copies the data from the coac-spellbook/ submodule into public/data/ before dev and build, so
 * the site serves data/manifest.json and the files it names from its own Pages. Icons, talent
 * backgrounds and site logos load from Spellbook's Pages.
 *
 * public/data/ is gitignored: the submodule pin is what's committed.
 */
import { cpSync, existsSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const spellbook = join(root, 'coac-spellbook')

const COPIES = ['data']
// Copied for Hourglass and Vanguard until both linked to Spellbook's Pages: cleared from older checkouts.
const RETIRED = ['icons', 'talent-backgrounds', 'sites']

if (!existsSync(join(spellbook, 'data', 'manifest.json'))) {
  console.error('coac-spellbook/ is empty. Run: git submodule update --init')
  process.exit(1)
}

for (const dir of RETIRED) rmSync(join(root, 'public', dir), { recursive: true, force: true })
for (const dir of COPIES) {
  const to = join(root, 'public', dir)
  rmSync(to, { recursive: true, force: true })
  cpSync(join(spellbook, dir), to, { recursive: true })
}
console.log(`Copied ${COPIES.join(', ')} from coac-spellbook/ into public/.`)
