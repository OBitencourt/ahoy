import "server-only";
import { ObjectId, type Filter } from "mongodb";
import { cache } from "react";
import { mongoClient } from "@/src/lib/mongodb.mjs";
import { io } from "next/cache";
import { headers } from "next/headers";
import { auth } from "@/src/lib/auth";
import type { ObjectListing } from "@/src/features/catalog/objects";
import type { User } from "@/src/features/account/users";

export const db = mongoClient.db(undefined, { ignoreUndefined: true });
export const session = cache(async () => {
  // Better Auth and the MongoDB driver read the current time during their work.
  await io();
  return auth.api.getSession({ headers: await headers() });
});

export type Review = {
  author: string;
  recipient: string;
  rating: number;
  artifactRating?: number;
  comment?: string;
  at: string;
};
export type Operation = {
  id: string;
  borrower: string;
  name: string;
  status:
    | "pendente"
    | "aceite"
    | "recusado"
    | "concluido"
    | "entrega"
    | "curso"
    | "devolucao"
    | "cancelado";
  payment?: "pendente" | "declarado" | "confirmado";
  start: string;
  end: string;
  created: string;
  updated: string;
  reviews: Review[];
  events?: {
    status:
      | Operation["status"]
      | "recebido"
      | "devolvido"
      | "avaliacao"
      | "antecipacaoPedida"
      | "antecipacaoAceite"
      | "antecipacaoRecusada"
      | "pagamentoDeclarado"
      | "pagamentoConfirmado"
      | "incidente";
    reason?: string;
    at: string;
    actor: string;
  }[];
  // null means public, absent means no evidence of the original audience.
  audience?: string | null;
  terms: {
    condition?: string;
    title: string;
    type: ObjectListing["type"];
    amount?: number;
    unit?: ObjectListing["priceUnit"];
    rental?: {
      unitCents: number;
      days: number;
      units: number;
      totalCents: number;
    };
  };
  incidents: {
    resolvedAt?: string;
    category?: string;
    author: string;
    text: string;
    at: string;
  }[];
};
export type ListingDoc = {
  _id: string;
  item: ObjectListing;
  searchText?: string;
  created: string;
  deleted: boolean;
  membershipRevision?: string;
  operations: Operation[];
};
export type Group = {
  _id: string;
  name: string;
  admin: string;
  revision?: string;
  departure?: { token: string; actor: string; at: string };
  closedAt?: string;
  members: string[];
};
export type Profile = {
  _id: string;
  name?: string;
  username?: string;
  bio?: string;
  location?: string;
  avatar?: string;
  following?: string[];
  favorites?: string[];
  preferences?: { requests: boolean; messages: boolean };
  seen?: string;
  seenIds?: string[];
};
export type Thread = {
  _id: string;
  members: string[];
  listing?: string;
  group?: string;
  updated: string;
};
export type ChatMessage = {
  _id: string;
  thread: string;
  author: string;
  name: string;
  text: string;
  at: string;
};
export const listings = db.collection<ListingDoc>("artifacts");
export const profiles = db.collection<Profile>("communityProfiles");
export const groups = db.collection<Group>("sharingGroups");
export const threads = db.collection<Thread>("conversations");
export const messages = db.collection<ChatMessage>("chatMessages");
export const iso = () => new Date().toISOString();
export const visibleFilter = cache(
  async (viewer?: string): Promise<Filter<ListingDoc>> => {
    const memberships = viewer
      ? await groups.distinct("_id", { members: viewer })
      : [];
    return {
      deleted: false,
      $or: [
        { "item.groupId": { $exists: false } },
        { "item.ownerId": viewer || "" },
        { "item.groupId": { $in: memberships } },
      ],
    };
  },
);
const accountIdentity = cache(async (id: string) => {
  if (!ObjectId.isValid(id)) return;
  return db
    .collection<{
      _id: ObjectId;
      name: string;
      image?: string;
      createdAt: Date;
    }>("user")
    .findOne(
      { _id: new ObjectId(id) },
      { projection: { name: 1, image: 1, createdAt: 1 } },
    );
});

export const profileFor = cache(async (id: string) =>
  profiles.findOne({ _id: id }),
);

export const communityIdentity = cache(async (id: string) => {
  if (!ObjectId.isValid(id)) return;
  await io();
  const [account, profile] = await Promise.all([
    accountIdentity(id),
    profileFor(id),
  ]);
  if (!account) return;
  return {
    id,
    name: profile?.name || account.name,
    avatar: profile?.avatar || account.image || "/assets/user-round.svg",
    username: profile?.username || "user." + id.slice(-8),
    location: profile?.location || "",
    bio: profile?.bio || "",
    memberSince: new Date(account.createdAt).toISOString(),
  };
});

export const publicUser = cache(
  async (id: string, publicOnly = false): Promise<User | undefined> => {
    const identity = await communityIdentity(id);
    if (!identity) return;
    const statistics = await listings
      .aggregate<{
        _id: null;
        completedShares: number;
        reviewCount: number;
        rating: number;
      }>([
        {
          $match: {
            $or: [{ "item.ownerId": id }, { "operations.borrower": id }],
            "operations.status": "concluido",
            ...(publicOnly && { "item.groupId": { $exists: false } }),
          },
        },
        { $unwind: "$operations" },
        {
          $match: {
            $or: [{ "item.ownerId": id }, { "operations.borrower": id }],
            "operations.status": "concluido",
            ...(publicOnly && {
              "item.groupId": { $exists: false },
              "operations.audience": { $type: "null" },
            }),
          },
        },
        {
          $project: {
            ratings: {
              $map: {
                input: {
                  $filter: {
                    input: { $ifNull: ["$operations.reviews", []] },
                    as: "review",
                    cond: { $eq: ["$$review.recipient", id] },
                  },
                },
                as: "review",
                in: "$$review.rating",
              },
            },
          },
        },
        {
          $group: {
            _id: null,
            completedShares: { $sum: 1 },
            reviewCount: { $sum: { $size: "$ratings" } },
            totalRating: { $sum: { $sum: "$ratings" } },
          },
        },
        {
          $project: {
            completedShares: 1,
            reviewCount: 1,
            rating: {
              $cond: [
                { $gt: ["$reviewCount", 0] },
                { $divide: ["$totalRating", "$reviewCount"] },
                0,
              ],
            },
          },
        },
      ])
      .next();
    const { completedShares, reviewCount, rating } = statistics ?? {
      completedShares: 0,
      reviewCount: 0,
      rating: 0,
    };
    return { ...identity, completedShares, reviewCount, rating };
  },
);
export async function memberThreads(user: string) {
  const memberGroups = await groups.distinct("_id", { members: user });
  return threads
    .find({
      $or: [
        { members: user, group: { $exists: false } },
        { group: { $in: memberGroups } },
      ],
    })
    .sort({ updated: -1 })
    .toArray();
}
export async function canReadThread(id: string, user: string) {
  const thread = await threads.findOne({ _id: id });
  return thread &&
    (thread.group
      ? !!(await groups.findOne({ _id: thread.group, members: user }))
      : thread.members.includes(user))
    ? thread
    : null;
}
