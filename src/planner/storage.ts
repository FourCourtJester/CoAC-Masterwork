import { type Build, EMPTY_BUILD, parseBuild, serializeBuild } from './build.ts'

const KEY = 'coa-planner-build'

/** The last build, saved in this browser. Storage can be unavailable (private windows): then nothing is kept. */
export function loadSavedBuild(): Build {
  try {
    const saved = localStorage.getItem(KEY)
    return saved ? parseBuild(new URLSearchParams(saved)) : EMPTY_BUILD
  } catch {
    return EMPTY_BUILD
  }
}

export function saveBuild(build: Build): void {
  try {
    localStorage.setItem(KEY, serializeBuild(build).toString())
  } catch {
    // Not kept; the URL still holds the build.
  }
}
