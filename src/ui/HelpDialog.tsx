import { COAC_DOMAIN, COAC_SITE, ISSUES_URL } from '../data/links.ts'
import { Dialog } from './Dialog.tsx'

/** How to use the site, from the top bar's help button. */
export function HelpDialog({ onClose }: { onClose: () => void }) {
  return (
    <Dialog title="How to use the planner" className="help" onClose={onClose}>
      <section>
        <h3>Masterwork and Conquest of AzerothCore</h3>
        <ul>
          <li>
            Masterwork is a gear planner for{' '}
            <a href={COAC_SITE} target="_blank" rel="noopener noreferrer">
              Conquest of AzerothCore
            </a>{' '}
            (CoAC), the World of Warcraft server with its own classes, talents and progression. It plans characters for that
            server only.
          </li>
          <li>
            Its items, enchants, talents and racials come from CoAC&rsquo;s server data and game client, with each item&rsquo;s
            drop, vendor or recipe, and only what the server&rsquo;s live phase offers.
          </li>
          <li>
            It&rsquo;s a fan project, not made by the CoAC team or Blizzard. For the game itself (accounts,
            downloads, news) go to{' '}
            <a href={COAC_SITE} target="_blank" rel="noopener noreferrer">
              {COAC_DOMAIN}
            </a>
            ; for a problem with the planner,{' '}
            <a href={ISSUES_URL} target="_blank" rel="noopener noreferrer">
              report it here
            </a>
            .
          </li>
        </ul>
      </section>
      <section>
        <h3>Characters</h3>
        <ul>
          <li>
            <strong>New character</strong> picks a name, class, race and spec. Every CoAC class can be any race.
          </li>
          <li>Characters are saved in this browser. Switch between them from the menu beside the name; the pencil edits one.</li>
          <li>
            The link button copies a link to the character, with its gear, enchants, weights, talents, conditionals and consumables. Whoever opens it can save a copy.
          </li>
          <li>
            <strong>Add-on</strong> in the top bar downloads Masterwork, a game add-on. Type <code>/mw copy</code> in the game, press Ctrl+C and
            open the link here: your race, spec, talents and gear, rolls and enchants included, ready to save.
          </li>
          <li>
            The add-on also logs fights for Hourglass: <code>/mw start</code> and <code>/mw stop</code> turn the game&rsquo;s combat log on
            and off, or <code>/mw log</code> opens a stopwatch with a Start/Stop button. The log is <code>Logs\WoWCombatLog.txt</code> in
            your game folder.
          </li>
        </ul>
      </section>
      <section>
        <h3>Gear</h3>
        <ul>
          <li>Click a slot to choose its item. The list holds what your class can use in that slot, in the current phase.</li>
          <li>Filter by source, armor type, stats you want, item level, and for weapons DPS and speed.</li>
          <li>
            Crafted gear rolls a random bonus (&ldquo;of the Tiger&rdquo;). Click the item to see every roll with its score, then pick
            the one you want.
          </li>
          <li>The arrow at the end of a row opens the item on {COAC_DOMAIN}.</li>
          <li>
            Hover a slot that can be enchanted and click the enchant button in its corner to pick an enchant. The enchant belongs
            to the slot, so it stays when you change the item, and counts while the item can take it. Enchants with a * do more
            than the totals show (a proc, weapon damage).
          </li>
          <li>The Enchants page lists every enchant you can get, by slot, with where it comes from.</li>
        </ul>
      </section>
      <section>
        <h3>Stats, weights, talents and consumables</h3>
        <ul>
          <li>
            <strong>Stats</strong> adds up your gear and talents. Beside each rating is what it comes to: a percentage, or progress
            toward a cap against a level 63 boss (9% melee hit, 17% spell hit, 26 expertise, 440 defense). Hover a stat with a
            dotted line to see how it&rsquo;s worked out.
          </li>
          <li>
            <strong>Stat weights</strong>: give a weight to the stats you care about. The slot picker then scores every item (each
            stat times its weight, added up), sorts by it, and shows how each compares with what you have on.
          </li>
          <li>
            <strong>Talents</strong> shows your class tree beside your spec&rsquo;s, as in the game. Click a talent to learn a
            rank, right-click (or shift-click) to give one back; point at one for its tooltip. Each tree has its own points (26 and 25 at level 60), and a row
            unlocks once enough points are spent in the tree above it; the number beside a row says how many. Your spec&rsquo;s
            signature talent comes with the spec, and talents a spec grants count by themselves. A square is an ability you cast,
            a circle a passive and an octagon a choice between two talents. Supports pick one buff per
            tier of their track. Bonuses for a weapon type count with a fitting weapon; ones needing a shield are listed but not counted.
          </li>
          <li>
            <strong>Conditionals</strong> lists what you have only some of the time: your class&rsquo;s stances and long buffs,
            what your talents give (buffs you cast, buffs from a proc at their most stacks, bonuses in a form) and debuffs they put
            on the target. They&rsquo;re off until you switch them on; Stats then counts them (item scores don&rsquo;t). Your
            race&rsquo;s passives are listed there too.
          </li>
          <li>
            <strong>Consumables</strong>: a flask or a battle and a guardian elixir, a food, and an oil or stone for each weapon,
            stacking as they do on the server. The best for your weights comes first. Stats counts them; item scores don&rsquo;t.
          </li>
        </ul>
      </section>
      <section>
        <h3>Items</h3>
        <ul>
          <li>The Items page searches everything in the current phase, with the same filters plus slot, weapon type and location.</li>
          <li>Click an item to see where it comes from and what it costs.</li>
        </ul>
      </section>
      <section>
        <h3>What&rsquo;s included</h3>
        <ul>
          <li>
            Items come from the CoAC server&rsquo;s own data, limited to the live phase (shown in the top bar): Mythic dungeons
            now, with raids added as they open.
          </li>
          <li>
            Something wrong or missing?{' '}
            <a href={ISSUES_URL} target="_blank" rel="noopener noreferrer">
              Report a problem
            </a>
            .
          </li>
        </ul>
      </section>
    </Dialog>
  )
}
