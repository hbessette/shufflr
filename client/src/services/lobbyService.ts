import type { CreateLobbyPayload, ErrorMsg, LobbyInfo, UserAuth } from "@shufflr/shared";
import { api, exceptionToErrorMsg } from "./api.ts";
import type { APIResponse } from "../util/types.ts";

const LOBBY_API_URL = `/api/lobby`;

/**
 * Gets all lobbies
 */
export const lobbyList = async (): APIResponse<LobbyInfo[]> => {
  try {
    const res = await api.get<LobbyInfo[] | ErrorMsg>(`${LOBBY_API_URL}/list`);
    return res.data;
  } catch (error) {
    return exceptionToErrorMsg(error);
  }
};

/**
 * Creates a new lobby
 */
export const createLobby = async (
  auth: UserAuth,
  payload: CreateLobbyPayload,
): APIResponse<LobbyInfo> => {
  try {
    const res = await api.post<LobbyInfo | ErrorMsg>(`${LOBBY_API_URL}/create`, { auth, payload });
    return res.data;
  } catch (error) {
    return exceptionToErrorMsg(error);
  }
};

/**
 * Joins a lobby by id
 */
export const joinLobby = async (auth: UserAuth, id: string): APIResponse<LobbyInfo> => {
  try {
    const res = await api.post<LobbyInfo | ErrorMsg>(`${LOBBY_API_URL}/${id}/join`, { auth });
    return res.data;
  } catch (error) {
    return exceptionToErrorMsg(error);
  }
};

/**
 * Leaves a lobby by id
 */
export const leaveLobby = async (auth: UserAuth, id: string): APIResponse<LobbyInfo> => {
  try {
    const res = await api.post<LobbyInfo | ErrorMsg>(`${LOBBY_API_URL}/${id}/leave`, { auth });
    return res.data;
  } catch (error) {
    return exceptionToErrorMsg(error);
  }
};

/**
 * Starts the lobby — only the host can do this
 */
export const startLobby = async (auth: UserAuth, id: string): APIResponse<LobbyInfo> => {
  try {
    const res = await api.post<LobbyInfo | ErrorMsg>(`${LOBBY_API_URL}/${id}/start`, { auth });
    return res.data;
  } catch (error) {
    return exceptionToErrorMsg(error);
  }
};

/**
 * Kicks a player from a waiting lobby — only the host can do this
 */
export const kickPlayer = async (
  auth: UserAuth,
  id: string,
  username: string,
): APIResponse<LobbyInfo> => {
  try {
    const res = await api.post<LobbyInfo | ErrorMsg>(`${LOBBY_API_URL}/${id}/kick`, {
      auth,
      payload: { username },
    });
    return res.data;
  } catch (error) {
    return exceptionToErrorMsg(error);
  }
};
