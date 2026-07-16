import { z } from "zod";
import type { SafeUserInfo } from "./user.types.ts";

// what the client sees for a community
export interface CommunityInfo {
  communityId: string;
  chatId: string;
  name: string;
  description: string;
  owner: SafeUserInfo;
  members: SafeUserInfo[];
  pending: SafeUserInfo[];
  createdAt: Date;
}

export type CreateCommunityPayload = z.infer<typeof zCreateCommunityPayload>;
export const zCreateCommunityPayload = z.object({
  name: z.string(),
  description: z.string(),
});
