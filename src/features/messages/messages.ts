import type { ObjectListing } from "../catalog/objects";
export type MessageDay = {
  label: string;
  messages: {
    author?: { id: string; name: string; avatar: string };
    id: string;
    from: "me" | "them";
    text: string;
    time: string;
  }[];
};
export type Conversation = {
  id: string;
  participant: { id: string; name: string; avatar: string };
  group: boolean;
  groupId?: string;
  object?: ObjectListing;
  updatedAt: string;
  unread: boolean;
  request?: { status: string; period: string; explanation: string };
  days: MessageDay[];
};
