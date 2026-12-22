/**
 * Copies the data from the coac-spellbook/ submodule into public/ before dev and build, so the
 * site serves data/manifest.json and the files it names from its own Pages.
 *
 * It also copies Spellbook's icons, talent backgrounds and site logos, so the old image URLs on
 * Masterwork's Pages (icons/<name>.png and the rest) keep working for Hourglass and Vanguard until
 * both link to Spellbook's Pages. Masterwork itself loads them from Spellbook's Pages. Drop
 * those three from COPIES once both siblings have switched.
 *
 * All four folders in public/ are gitignored: the submodule pin is what's committed.
 */
import { cpSync, existsSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const spellbook = join(root, 'coac-spellbook')

const COPIES = ['data', 'icons', 'talent-backgrounds', 'sites']

if (!existsSync(join(spellbook, 'data', 'manifest.json'))) {
  console.error('coac-spellbook/ is empty. Run: git submodule update --init')
  process.exit(1)
}

for (const dir of COPIES) {
  const to = join(root, 'public', dir)
  rmSync(to, { recursive: true, force: true })
  cpSync(join(spellbook, dir), to, { recursive: true })
}
console.log(`Copied ${COPIES.join(', ')} from coac-spellbook/ into public/.`)
