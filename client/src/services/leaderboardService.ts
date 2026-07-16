import type { LeaderboardSnapshot, UserAuth } from "@shufflr/shared";
import { api, exceptionToErrorMsg } from "./api.ts";
import type { APIResponse } from "../util/types.ts";

const BASE = `/api/leaderboard`;

export const getLeaderboard = async (
  page: number,
  auth?: UserAuth,
): APIResponse<LeaderboardSnapshot> => {
  try {
    const params = auth
      ? { authUsername: auth.username, authPassword: auth.password, page }
      : { page };
    const res = await api.get<LeaderboardSnapshot>(BASE, { params });
    return res.data;
  } catch (error) {
    return exceptionToErrorMsg(error);
  }
};

export const getCommunityLeaderboard = async (
  communityId: string,
  page: number,
  auth?: UserAuth,
): APIResponse<LeaderboardSnapshot> => {
  try {
    const params = auth
      ? { authUsername: auth.username, authPassword: auth.password, page }
      : { page };
    const res = await api.get<LeaderboardSnapshot>(`${BASE}/community/${communityId}`, { params });
    return res.data;
  } catch (error) {
    return exceptionToErrorMsg(error);
  }
};
