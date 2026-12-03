export interface Attempt { id: string; challengeId: string; correct: boolean; createdAt: string }
export interface ChallengeProgress { challengeId: string; completed: boolean; bestScore: number; attemptCount: number; lastAttemptAt: string; lastCorrect: boolean }
export function mergeAttempts(...groups: readonly Attempt[][]): Attempt[] {
  const merged = new Map<string, Attempt>();
  for (const group of groups) for (const attempt of group) if (!merged.has(attempt.id)) merged.set(attempt.id, { ...attempt });
  return [...merged.values()].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.id.localeCompare(b.id));
}
export function summarizeProgress(attempts: readonly Attempt[]): Record<string, ChallengeProgress> {
  const result: Record<string, ChallengeProgress> = {};
  for (const attempt of mergeAttempts([...attempts])) {
    const previous = result[attempt.challengeId];
    const completed = Boolean(previous?.completed || attempt.correct);
    result[attempt.challengeId] = { challengeId: attempt.challengeId, completed, bestScore: completed ? 100 : 0,
      attemptCount: (previous?.attemptCount ?? 0) + 1, lastAttemptAt: attempt.createdAt, lastCorrect: attempt.correct };
  }
  return result;
}
export function parseAttempts(raw: string | null, allowedIds: readonly string[]): Attempt[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return mergeAttempts(parsed.filter((value): value is Attempt => typeof value === "object" && value !== null
      && typeof value.id === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value.id)
      && typeof value.challengeId === "string" && allowedIds.includes(value.challengeId)
      && typeof value.correct === "boolean" && typeof value.createdAt === "string" && Number.isFinite(Date.parse(value.createdAt))));
  } catch { return []; }
}
export const GUEST_KEY = "logic-connect:guest:v1";
export const userKey = (id: string) => "logic-connect:user:" + id + ":v1";
