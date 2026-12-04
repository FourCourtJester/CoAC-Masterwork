import { Fragment } from 'react'
import { parseColorCodes, stripSpellTags } from '../data/gameText.ts'

/**
 * Renders game text, honouring |c colour codes (which can span lines) and line breaks, without the
 * spell markup the client works out itself.
 */
export function GameText({ text }: { text: string }) {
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
