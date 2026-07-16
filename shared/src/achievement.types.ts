/**
 * Response for GET /api/stats/:username/achievements.
 */
export interface AchievementEntry {
  id: string;
  name: string;
  description: string;
  unlocked: boolean;
  progress?: number;
  target?: number;
}
