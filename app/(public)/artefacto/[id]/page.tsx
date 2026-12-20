import { ParticipantAvatar } from "@/src/features/messages/conversationList";
import { communityIdentity, type Review } from "@/src/server/store";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import ProductDescription from "@/src/features/catalog/productDescription";
import ProductGallery from "@/src/features/catalog/productGallery";
import ProductSummary from "@/src/features/catalog/productSummary";
import SimilarObjects from "@/src/features/catalog/similarObject";
import { session, publicUser } from "@/src/server/store";
import { artifactDetail, relatedArtifacts } from "@/src/server/catalog";

type ProductPageProps = {
  params: Promise<{ id: string }>;
};

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const [{ id }, viewer] = await Promise.all([params, session()]);
  const result = await artifactDetail(id, viewer?.user.id);
  if (!result)
    return {
      title: "Artefacto indisponível — Ahoy",
      robots: { index: false, follow: false },
    };
  return {
    title: result.item.groupId
      ? "Artefacto privado — Ahoy"
      : result.item.title + " — Ahoy",
    ...(result.item.groupId
      ? { robots: { index: false, follow: false } }
      : { description: result.item.description.slice(0, 160) }),
  };
}
// A página não faz `await params`: passa a promise a um componente dentro de <Suspense>.
export default function ProductPage({ params }: ProductPageProps) {
  return (
    <main className="flex flex-col gap-8 px-6 pb-12 pt-8 xl:px-30">
      <Suspense fallback={<ProductSkeleton />}>
        <ProductContent params={params} />
      </Suspense>
    </main>
  );
}

async function ProductContent({ params }: ProductPageProps) {
  const [{ id }, sessionData] = await Promise.all([params, session()]);
  const viewer = sessionData?.user.id;
  const result = await artifactDetail(id, viewer);
  if (!result) notFound();

  const { item: object, reviews } = result;
  const [owner, similar] = await Promise.all([
    publicUser(object.ownerId, true),
    relatedArtifacts(object, viewer),
  ]);
  if (!owner) notFound();
  return (
    <>
      <nav aria-label="Percurso" className="text-xs leading-5 text-muted">
        <Link href="/" className="hover:underline">
          Explorar
        </Link>
        <span aria-hidden="true"> &gt; </span>
        {object.category}
        <span aria-hidden="true"> &gt; </span>
        <span aria-current="page">{object.title}</span>
      </nav>

      <div className="flex flex-col gap-12 lg:flex-row lg:items-start">
        <div className="flex w-full flex-col gap-8 lg:w-[52%] lg:shrink-0">
          <ProductGallery
            title={object.title}
            photos={[object.photo, ...object.extraPhotos]}
          />
          <ProductDescription object={object} owner={owner} />
        </div>

        <ProductSummary object={object} owner={owner} viewer={viewer} />
      </div>

      <ArtifactReviews reviews={reviews} />
      <SimilarObjects objects={similar} />
    </>
  );
}

// Fallback enquanto os dados do pedido (params) não estão disponíveis
function ProductSkeleton() {
  return (
    <div
      className="flex animate-pulse flex-col gap-12 lg:flex-row lg:items-start"
      aria-hidden="true"
    >
      <div className="aspect-620/465 w-full rounded-2xl bg-line lg:w-[52%] lg:shrink-0" />
      <div className="flex w-full flex-1 flex-col gap-4">
        <div className="h-6 w-24 rounded-md bg-line" />
        <div className="h-11 w-3/4 rounded-lg bg-line" />
        <div className="h-24 w-full rounded-xl bg-line" />
      </div>
    </div>
  );
}

function Stars({ value }: { value: number }) {
  return (
    <span
      aria-hidden
      className="relative inline-block text-xl leading-none whitespace-nowrap text-muted"
    >
      ☆☆☆☆☆
      <span
        className="absolute inset-0 overflow-hidden text-star"
        style={{ width: value * 20 + "%" }}
      >
        ★★★★★
      </span>
    </span>
  );
}
async function ArtifactReviews({ reviews }: { reviews: Review[] }) {
  const authors = await Promise.all(
    reviews.map((r) => communityIdentity(r.author)),
  );
  const average = reviews.length
    ? reviews.reduce((sum, r) => sum + (r.artifactRating ?? 0), 0) /
      reviews.length
    : null;
  return (
    <section className="panel grid gap-4">
      <h2>Avaliações do artefacto</h2>
      {average === null ? (
        <p className="text-muted">Este artefacto ainda não tem avaliações.</p>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <strong className="text-2xl text-navy">
            {average.toLocaleString("pt-PT", { maximumFractionDigits: 1 })}/5
          </strong>
          <Stars value={average} />
          <span>
            {reviews.length} {reviews.length === 1 ? "avaliação" : "avaliações"}
          </span>
        </div>
      )}
      {reviews.map((r, i) => {
        const author = authors[i];
        return (
          <article
            className="border-t border-line pt-4 grid gap-3"
            key={r.author + r.at}
          >
            <div className="flex flex-wrap gap-3 items-center justify-between">
              <div className="flex items-center gap-3">
                <ParticipantAvatar
                  user={author || { name: "Utilizador", avatar: "" }}
                />
                <div>
                  {author ? (
                    <Link
                      className="font-bold hover:underline wrap-anywhere"
                      href={"/utilizadores/" + author.id}
                    >
                      {author.name}
                    </Link>
                  ) : (
                    "Utilizador indisponível"
                  )}
                  <time className="block text-sm text-muted" dateTime={r.at}>
                    {new Date(r.at).toLocaleDateString("pt-PT", {
                      timeZone: "Europe/Lisbon",
                    })}
                  </time>
                </div>
              </div>
              <div className="flex gap-2 items-center">
                <Stars value={r.artifactRating ?? 0} />
                <strong>{r.artifactRating}/5</strong>
              </div>
            </div>
            {r.comment && (
              <p className="whitespace-pre-wrap wrap-anywhere">{r.comment}</p>
            )}
          </article>
        );
      })}
    </section>
  );
}
