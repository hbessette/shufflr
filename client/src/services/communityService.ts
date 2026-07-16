import type { APIResponse } from "../util/types.ts";
import { api, exceptionToErrorMsg } from "./api.ts";
import type { CommunityInfo, CreateCommunityPayload, ErrorMsg, UserAuth } from "@shufflr/shared";

const COMMUNITY_API_URL = `/api/community`;

/**
 * Sends a GET request to get all communities
 */
export const communityList = async (): APIResponse<CommunityInfo[]> => {
  try {
    const res = await api.get<CommunityInfo[] | ErrorMsg>(`${COMMUNITY_API_URL}/list`);
    return res.data;
  } catch (error) {
    return exceptionToErrorMsg(error);
  }
};

/**
 * Sends a POST request to create a new community
 */
export const createCommunity = async (
  auth: UserAuth,
  payload: CreateCommunityPayload,
): APIResponse<CommunityInfo> => {
  try {
    const res = await api.post<CommunityInfo | ErrorMsg>(`${COMMUNITY_API_URL}/create`, {
      auth,
      payload,
    });
    return res.data;
  } catch (error) {
    return exceptionToErrorMsg(error);
  }
};

/**
 * Sends a POST request to join a community
 */
export const joinCommunity = async (auth: UserAuth, id: string): APIResponse<CommunityInfo> => {
  try {
    // join endpoint only needs auth, no payload
    const res = await api.post<CommunityInfo | ErrorMsg>(`${COMMUNITY_API_URL}/${id}/join`, {
      auth,
    });
    return res.data;
  } catch (error) {
    return exceptionToErrorMsg(error);
  }
};

/**
 * Sends a POST request to leave a community
 */
export const leaveCommunity = async (auth: UserAuth, id: string): APIResponse<CommunityInfo> => {
  try {
    // leave endpoint only needs auth, no payload
    const res = await api.post<CommunityInfo | ErrorMsg>(`${COMMUNITY_API_URL}/${id}/leave`, {
      auth,
    });
    return res.data;
  } catch (error) {
    return exceptionToErrorMsg(error);
  }
};

/**
 * Sends a GET request to get a single community by id
 */
export const getCommunityById = async (id: string): APIResponse<CommunityInfo> => {
  try {
    const res = await api.get<CommunityInfo | ErrorMsg>(`${COMMUNITY_API_URL}/${id}`);
    return res.data;
  } catch (error) {
    return exceptionToErrorMsg(error);
  }
};

/**
 * Sends a POST request to accept a pending member
 */
export const acceptMember = async (
  auth: UserAuth,
  id: string,
  username: string,
): APIResponse<CommunityInfo> => {
  try {
    const res = await api.post<CommunityInfo | ErrorMsg>(`${COMMUNITY_API_URL}/${id}/accept`, {
      auth,
      payload: { username },
    });
    return res.data;
  } catch (error) {
    return exceptionToErrorMsg(error);
  }
};

/**
 * Sends a POST request to reject a pending member
 */
export const rejectMember = async (
  auth: UserAuth,
  id: string,
  username: string,
): APIResponse<CommunityInfo> => {
  try {
    const res = await api.post<CommunityInfo | ErrorMsg>(`${COMMUNITY_API_URL}/${id}/reject`, {
      auth,
      payload: { username },
    });
    return res.data;
  } catch (error) {
    return exceptionToErrorMsg(error);
  }
};

/**
 * Fetches the list of usernames currently online in a community (watching via socket).
 */
export const getOnlineMembers = async (id: string): APIResponse<string[]> => {
  try {
    const res = await api.get<string[] | ErrorMsg>(`${COMMUNITY_API_URL}/${id}/online`);
    return res.data;
  } catch (error) {
    return exceptionToErrorMsg(error);
  }
};

/**
 * Sends a POST request to remove a member from a community
 */
export const removeMember = async (
  auth: UserAuth,
  id: string,
  username: string,
): APIResponse<CommunityInfo> => {
  try {
    const res = await api.post<CommunityInfo | ErrorMsg>(`${COMMUNITY_API_URL}/${id}/remove`, {
      auth,
      payload: { username },
    });
    return res.data;
  } catch (error) {
    return exceptionToErrorMsg(error);
  }
};
