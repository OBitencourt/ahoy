import type { Metadata } from "next";
import { Suspense } from "react";
import AccountSettings from "@/src/features/account/accountSettings";
import { notFound } from "next/navigation";
import { requireUser } from "@/src/server/pages";
import { publicUser, profileFor } from "@/src/server/store";

export const metadata: Metadata = {
  title: "A minha conta — Ahoy",
};

async function AccountContent() {
  const account = await requireUser();

  const user = await publicUser(account.id);
  if (!user) notFound();
  const preferences = (await profileFor(user.id))?.preferences;
  return (
    <AccountSettings
      user={{ ...user, email: account.email }}
      preferences={preferences}
    />
  );
}

export default function AccountPage() {
  return (
    <main className="flex flex-col gap-9 px-6 pb-12 pt-10 xl:px-30">
      <div className="flex flex-col gap-2">
        <h1 className="text-[36px] font-bold leading-11 text-on-teal">
          A minha conta
        </h1>
        <p className="text-base font-normal leading-6 text-muted">
          O teu perfil, os teus dados e as tuas preferências.
        </p>
      </div>

      <Suspense
        fallback={<div className="h-96 animate-pulse rounded-xl bg-sky" />}
      >
        <AccountContent />
      </Suspense>
    </main>
  );
}
