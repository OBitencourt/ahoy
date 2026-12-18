import "server-only";
import { cache } from "react";
import type { Filter, Sort } from "mongodb";
import { foldSearch } from "@/src/lib/search-text.mjs";
import type {
  ListingType,
  ObjectListing,
} from "@/src/features/catalog/objects";
import { listings, profileFor, visibleFilter, type ListingDoc } from "./store";

// Discovery is public even when the viewer has direct access to private items.
const publicListings: Filter<ListingDoc> = {
  deleted: false,
  "item.groupId": { $exists: false },
};
const PAGE_SIZE = 8;

export type CatalogFilters = {
  query: string;
  city: string;
  category: string;
  type: string;
  price: string;
  status: string;
  order: string;
  page: number;
};

export function readCatalogFilters(
  params: Record<string, string | string[] | undefined>,
): CatalogFilters {
  function text(key: string) {
    const value = params[key];
    return typeof value === "string" ? value.trim().slice(0, 100) : "";
  }
  function allowed(key: string, values: readonly string[]) {
    const value = text(key);
    return values.includes(value) ? value : "";
  }
  const page = Number(text("pagina"));
  return {
    query: text("q"),
    city: text("localidade"),
    category: text("categoria"),
    type: allowed("tipo", ["doacao", "emprestimo", "aluguer"]),
    price: allowed("preco", ["gratis", "pago"]),
    status: allowed("disponibilidade", ["ativo", "indisponivel", "concluido"]),
    order: allowed("ordem", ["az"]),
    page: Number.isSafeInteger(page) && page > 0 ? page : 1,
  };
}

function escapeRegex(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function matchQuery(query: string): Filter<ListingDoc> {
  const keyword = foldSearch(query);
  const oldAccentClasses: Record<string, string> = {
    a: "[aáàâãä]",
    c: "[cç]",
    e: "[eéèêë]",
    i: "[iíìîï]",
    o: "[oóòôõö]",
    u: "[uúùûü]",
  };
  // Older published documents have no searchText until their next edit.
  const legacyPattern = Array.from(
    keyword,
    (letter) => oldAccentClasses[letter] ?? escapeRegex(letter),
  ).join("");
  const legacy = new RegExp(legacyPattern, "i");
  return {
    $or: [
      { searchText: new RegExp(escapeRegex(keyword)) },
      {
        searchText: { $exists: false },
        $or: [
          { "item.title": legacy },
          { "item.description": legacy },
          { "item.category": legacy },
          { "item.city": legacy },
        ],
      },
    ],
  };
}

const favoritesFor = cache(async (viewer?: string) => {
  const profile = viewer && (await profileFor(viewer));
  return new Set(profile ? profile.favorites : []);
});

function withFavorite(item: ObjectListing, favorites: Set<string>) {
  return { ...item, saved: favorites.has(item.id) };
}

export async function searchCatalog(
  viewer: string | undefined,
  filters: CatalogFilters,
) {
  const visible = publicListings;
  const conditions: Filter<ListingDoc>[] = [visible];
  if (filters.query) conditions.push(matchQuery(filters.query));
  if (filters.city) conditions.push({ "item.city": filters.city });
  if (filters.category) conditions.push({ "item.category": filters.category });
  if (filters.type)
    conditions.push({ "item.type": filters.type as ListingType });
  if (filters.price)
    conditions.push({
      "item.type": filters.price === "pago" ? "aluguer" : { $ne: "aluguer" },
    });
  if (filters.status)
    conditions.push({
      "item.status":
        filters.status === "ativo" ? { $in: ["ativo", null] } : filters.status,
    });
  const match: Filter<ListingDoc> = { $and: conditions };
  const order: Sort =
    filters.order === "az"
      ? { "item.title": 1, _id: 1 }
      : { created: -1, _id: 1 };
  const [total, cities, categories, favorites] = await Promise.all([
    listings.countDocuments(match),
    listings.distinct("item.city", visible),
    listings.distinct("item.category", visible),
    favoritesFor(viewer),
  ]);
  const pages = Math.ceil(total / PAGE_SIZE);
  const page = Math.min(filters.page, Math.max(1, pages));
  const results = listings.find(match, { projection: { item: 1 } });
  if (filters.order === "az") results.collation({ locale: "pt" });
  const docs = await results
    .sort(order)
    .skip((page - 1) * PAGE_SIZE)
    .limit(PAGE_SIZE)
    .toArray();
  return {
    items: docs.map((doc) => withFavorite(doc.item, favorites)),
    total,
    pages,
    page,
    cities: cities.filter(Boolean).sort((a, b) => a.localeCompare(b, "pt")),
    categories: categories
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b, "pt")),
  };
}

export const artifactDetail = cache(async (id: string, viewer?: string) => {
  const [filter, favorites] = await Promise.all([
    visibleFilter(viewer),
    favoritesFor(viewer),
  ]);
  const doc = await listings.findOne(
    { ...filter, _id: id },
    {
      projection: {
        item: 1,
        "operations.reviews": 1,
        "operations.status": 1,
        "operations.audience": 1,
        "operations.borrower": 1,
      },
    },
  );
  if (!doc) return;
  return {
    item: withFavorite(doc.item, favorites),
    reviews: doc.operations.flatMap((op) =>
      op.status === "concluido" && op.audience === (doc.item.groupId ?? null)
        ? op.reviews.filter(
            (review) => review.author === op.borrower && review.artifactRating,
          )
        : [],
    ),
  };
});

export async function relatedArtifacts(item: ObjectListing, viewer?: string) {
  const favorites = await favoritesFor(viewer);
  const docs = await listings
    .find(
      { ...publicListings, _id: { $ne: item.id }, "item.type": item.type },
      { projection: { item: 1 } },
    )
    .sort({ created: -1 })
    .limit(2)
    .toArray();
  return docs.map((doc) => withFavorite(doc.item, favorites));
}

export async function artifactsByOwner(owner: string, viewer?: string) {
  const favorites = await favoritesFor(viewer);
  const docs = await listings
    .find(
      { ...publicListings, "item.ownerId": owner },
      { projection: { item: 1 } },
    )
    .sort({ created: -1 })
    .toArray();
  return docs.map((doc) => withFavorite(doc.item, favorites));
}

export async function favoriteArtifacts(viewer: string) {
  const [profile, visible] = await Promise.all([
    profileFor(viewer),
    visibleFilter(viewer),
  ]);
  const favorites = new Set(profile?.favorites ?? []);
  if (!favorites.size) return [];

  const docs = await listings
    .find(
      { ...visible, _id: { $in: [...favorites] } },
      { projection: { item: 1 } },
    )
    .sort({ created: -1 })
    .toArray();
  return docs.map((doc) => withFavorite(doc.item, favorites));
}
