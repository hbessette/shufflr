import type { CommunityInfo, ErrorMsg } from "@shufflr/shared";
import { useEffect, useState } from "react";
import { communityList } from "../services/communityService.ts";
import useLoginContext from "./useLoginContext.ts";

/**
 * Custom hook to get the list of all communities, with live updates
 * when community membership changes (accept/reject/leave/join).
 * @returns A message to display to the user (Loading... or an error message), or a list
 */
export default function useCommunityList(): null | { message: string } | CommunityInfo[] {
  const { socket } = useLoginContext();
  const [communities, setCommunities] = useState<CommunityInfo[] | ErrorMsg | null>(null);

  useEffect(() => {
    const fetch = () => communityList().then(setCommunities);
    fetch();
    socket.on("communityUpdated", fetch);
    return () => {
      socket.off("communityUpdated", fetch);
    };
  }, [socket]);

  if (!communities) return null;
  if ("error" in communities) return { message: `Error: ${communities.error}` };
  if (communities.length === 0) return { message: "No communities found..." };
  return communities;
}
