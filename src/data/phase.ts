/**
 * The phase players call a server release stage, as coac-logs numbers them: normal and Heroic
 * dungeons came out together as Phase 0, and each stage after counts on from there (Mythic
 * dungeons, server stage 2, is Phase 1). The data keeps the server's own stage numbers.
 */
export function phaseLabel(stage: number): number {
  return Math.max(0, stage - 1)
}
