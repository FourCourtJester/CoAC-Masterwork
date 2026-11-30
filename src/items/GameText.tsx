import { parseColorCodes } from '../data/gameText.ts'

/** Renders game text, honouring |c colour codes. */
export function GameText({ text }: { text: string }) {
  return (
    <>
      {parseColorCodes(text).map((segment, i) =>
        segment.color ? (
          <span key={i} style={{ color: segment.color }}>
            {segment.text}
          </span>
        ) : (
          <span key={i}>{segment.text}</span>
        ),
      )}
    </>
  )
}
