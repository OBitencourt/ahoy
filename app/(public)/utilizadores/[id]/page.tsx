import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import ProfileHeader from "@/src/features/account/profileHeader";
import ProfileObjects from "@/src/features/account/profileObjects";
import ProfileStats from "@/src/features/account/profileStats";
import {
  publicUser,
  session,
  profileFor,
  communityIdentity,
} from "@/src/server/store";
import { artifactsByOwner } from "@/src/server/catalog";
type PageProps = { params: Promise<{ id: string }> };

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const user = await communityIdentity((await params).id);
  return user
    ? { title: user.name + " — Ahoy" }
    : {
        title: "Perfil indisponível — Ahoy",
        robots: { index: false, follow: false },
      };
}
function ProfileSkeleton() {
  return (
    <div className="flex animate-pulse flex-col gap-10" aria-hidden="true">
      <div className="flex gap-8">
        <div className="size-40 rounded-full bg-sky" />
        <div className="flex flex-1 flex-col gap-3">
          <div className="h-10 w-72 rounded-xl bg-sky" />
          <div className="h-6 w-40 rounded-xl bg-sky" />
          <div className="h-13 w-full max-w-182 rounded-xl bg-sky" />
        </div>
      </div>
      <div className="h-16 rounded-xl bg-sky" />
    </div>
  );
}

async function ProfileContent({ params }: PageProps) {
  const [{ id }, sessionData] = await Promise.all([params, session()]);
  const viewer = sessionData?.user.id;
  const user = await publicUser(id, true);
  if (!user) notFound();
  const [userObjects, profile] = await Promise.all([
    artifactsByOwner(id, viewer),
    viewer ? profileFor(viewer) : null,
  ]);
  const following = profile?.following?.includes(id) ?? false;
  const firstName = user.name.split(" ")[0];

  return (
    <>
      <div className="flex flex-col gap-7">
        <ProfileHeader user={user} viewer={viewer} following={following} />
        <ProfileStats user={user} publishedCount={userObjects.length} />
      </div>

      <ProfileObjects firstName={firstName} objects={userObjects} />
    </>
  );
}

export default function PublicProfilePage({ params }: PageProps) {
  return (
    <main className="flex flex-col gap-10 px-6 pb-10 pt-8 xl:px-30">
      <Suspense fallback={<ProfileSkeleton />}>
        <ProfileContent params={params} />
      </Suspense>
    </main>
  );
}
