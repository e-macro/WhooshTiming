/** FIA points for race finishing positions (P1 → P10). */
export const RACE_POINTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1] as const;
export const SPRINT_POINTS = [8, 7, 6, 5, 4, 3, 2, 1] as const;
export const isSprint = (name: string) => name === 'Sprint'

export function pointsForPosition(position: number, sessionName: string): number {
  const table = isSprint(sessionName) ? SPRINT_POINTS : RACE_POINTS
  return table[position - 1] ?? 0
}
