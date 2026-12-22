import { Fragment } from 'react'
import { parseColorCodes, SECTION_BREAK, stripSpellTags } from '../../coac-spellbook/schema/gameText.ts'

/**
 * Renders game text, honouring |c colour codes (which can span lines) and line breaks, without the
 * spell markup the client works out itself. A linked spell's text comes after a rule.
 */
export function GameText({ text }: { text: string }) {
  return (
    <>
      {text.split(SECTION_BREAK).map((section, s) => (
        <Fragment key={s}>
          {s > 0 && <hr className="tooltip-rule" />}
          <Section text={section} />
        </Fragment>
      ))}
    </>
  )
}

function Section({ text }: { text: string }) {
  return (
    <>
      {parseColorCodes(stripSpellTags(text)).map((segment, i) => {
        const lines = segment.text.split(/\r?\n/)
        const content = lines.map((line, n) => (
          <Fragment key={n}>
            {n > 0 && <br />}
            {line}
          </Fragment>
        ))
        return segment.color ? (
          <span key={i} style={{ color: segment.color }}>
            {content}
          </span>
        ) : (
          <Fragment key={i}>{content}</Fragment>
        )
      })}
    </>
  )
}
