import { z } from "zod";
import type { RestAPI } from "../types.ts";
import { checkAuth } from "../services/auth.service.ts";
import { getCommunityMemberIds } from "../services/community.service.ts";
import type { LeaderboardSnapshot } from "@shufflr/shared";
import { getLeaderboardSnapshot } from "../services/leaderboard.service.ts";

const zQuery = z.object({
  page: z.coerce.number().int().positive().default(1),
  authUsername: z.string().optional(),
  authPassword: z.string().optional(),
});

async function resolveUserId(
  authUsername: string | undefined,
  authPassword: string | undefined,
): Promise<string | undefined> {
  if (!authUsername || !authPassword) return undefined;
  const user = await checkAuth({ username: authUsername, password: authPassword });
  return user?.userId;
}

export const getLeaderboard: RestAPI<LeaderboardSnapshot> = async (req, res) => {
  try {
    const { page, authUsername, authPassword } = zQuery.parse(req.query);
    const userId = await resolveUserId(authUsername, authPassword);
    const snapshot = await getLeaderboardSnapshot(page, userId);
    res.json(snapshot);
  } catch {
    res.status(400).json({ error: "Bad request" });
  }
};

export const getCommunityLeaderboard: RestAPI<LeaderboardSnapshot, { id: string }> = async (
  req,
  res,
) => {
  try {
    const { id: communityId } = req.params;
    const { page, authUsername, authPassword } = zQuery.parse(req.query);
    const userId = await resolveUserId(authUsername, authPassword);
    const memberIds = await getCommunityMemberIds(communityId);
    if (!memberIds) {
      res.status(404).json({ error: "Community not found" });
      return;
    }
    const snapshot = await getLeaderboardSnapshot(page, userId, new Set(memberIds));
    res.json(snapshot);
  } catch {
    res.status(400).json({ error: "Bad request" });
  }
};
