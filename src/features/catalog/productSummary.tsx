import { unitLabel, amountLabel } from "@/src/utils/artifactDetails";
import ListingActions from "./listingActions";
import Image from "next/image";
import type { ObjectListing } from "@/src/features/catalog/objects";
import type { User } from "@/src/features/account/users";
import FavoriteButton from "./favoriteButton";
import ListingBadge from "./listingBadge";
import OwnerCard from "./ownerCard";
import { getListingCopy } from "./listing-copy";

export default function ProductSummary({
  object,
  owner,
  viewer,
}: {
  object: ObjectListing;
  owner: User;
  viewer?: string;
}) {
  const { type, title, category, state, city, pricePerDay, condition, saved } =
    object;
  const [ownerFirstName] = owner.name.split(" ");
  const { requestLabel, availability } = getListingCopy(object, ownerFirstName);

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-6">
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <ListingBadge type={type} />
          <FavoriteButton id={object.id} saved={saved} />
        </div>
        <h1 className="text-[36px] font-bold leading-[44px] text-on-teal">
          {title}
        </h1>
        <p className="text-sm font-normal leading-[22px] text-muted">
          {category} · {state}
        </p>
        <p className="flex items-center gap-1.5 text-sm font-normal text-ink">
          <Image
            src="/assets/map-pin.svg"
            width={18}
            height={18}
            alt=""
            className="shrink-0"
          />
          {city.includes(",") ? city : city + ", Portugal"}
        </p>
      </div>

      <div className="flex flex-col gap-3.5">
        {pricePerDay !== undefined ? (
          <p className="flex items-baseline gap-1.5">
            <span className="text-[32px] font-bold text-navy">
              {amountLabel(pricePerDay)}
            </span>
            <span className="text-base font-normal text-muted">
              / {unitLabel(object.priceUnit)}
            </span>
          </p>
        ) : (
          <p className="flex items-baseline gap-1.5">
            <span className="text-[32px] font-bold text-navy">Grátis</span>
            <span className="text-base font-normal text-muted">
              {condition}
            </span>
          </p>
        )}

        <div className="flex flex-col gap-1.5 rounded-xl bg-mint p-4">
          <p className="flex items-center gap-2 text-sm font-bold text-navy">
            <span
              className="size-[7px] shrink-0 rounded-full bg-teal"
              aria-hidden="true"
            />
            {object.status === "concluido"
              ? "Partilha concluída"
              : object.status === "indisponivel"
                ? "Indisponível para pedidos"
                : "Disponível para pedidos"}
          </p>
          <p className="text-sm font-normal leading-[22px] text-muted">
            {(!object.status || object.status === "ativo") && availability}
          </p>
        </div>
      </div>

      <ListingActions item={object} viewer={viewer} label={requestLabel} />
      <OwnerCard owner={owner} />
    </div>
  );
}
