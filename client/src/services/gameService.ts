import type { ErrorMsg, GameInfo, GameKey, UserAuth, WithAuth } from "@shufflr/shared";
import { api, exceptionToErrorMsg } from "./api.ts";
import type { APIResponse } from "../util/types.ts";

const GAME_API_URL = `/api/game`;

/**
 * Sends a POST request to create a game
 */
export const createGame = async (
  auth: UserAuth,
  gameKey: GameKey,
  options?: unknown,
): APIResponse<GameInfo> => {
  try {
    const res = await api.post<GameInfo | ErrorMsg>(`${GAME_API_URL}/create`, {
      auth,
      payload: { gameKey, options },
    });
    return res.data;
  } catch (error) {
    return exceptionToErrorMsg(error);
  }
};

/**
 * Sends a GET request to get a game
 */
export const getGameById = async (gameId: string): APIResponse<GameInfo> => {
  try {
    const res = await api.get<GameInfo | ErrorMsg>(`${GAME_API_URL}/${gameId}`);
    return res.data;
  } catch (error) {
    return exceptionToErrorMsg(error);
  }
};

/**
 * Sends a POST request to create a rematch of a finished game
 */
export const rematchGame = async (auth: UserAuth, gameId: string): APIResponse<GameInfo> => {
  try {
    const body: WithAuth<Record<string, never>> = { auth, payload: {} };
    const res = await api.post<GameInfo | ErrorMsg>(`${GAME_API_URL}/${gameId}/rematch`, body);
    return res.data;
  } catch (error) {
    return exceptionToErrorMsg(error);
  }
};

export interface GameListPage {
  games: GameInfo[];
  hasMore: boolean;
}

export interface GameListFilters {
  page?: number;
  limit?: number;
  statuses?: string[];
  since?: string;
  gameTypes?: string[];
  playerBuckets?: string[];
  player?: string;
  createdBy?: string;
}

/**
 * Sends a GET request for a page of games
 */
export const gameList = async (filters: GameListFilters = {}): APIResponse<GameListPage> => {
  try {
    const { statuses, gameTypes, playerBuckets, ...rest } = filters;
    const params: Record<string, unknown> = { ...rest };
    if (statuses?.length) params.statuses = statuses.join(",");
    if (gameTypes?.length) params.gameTypes = gameTypes.join(",");
    if (playerBuckets?.length) params.playerBuckets = playerBuckets.join(",");
    const res = await api.get<GameListPage | ErrorMsg>(`${GAME_API_URL}/list`, { params });
    return res.data;
  } catch (error) {
    return exceptionToErrorMsg(error);
  }
};
