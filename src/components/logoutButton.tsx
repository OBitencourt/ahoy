"use client";

import { useRouter } from "next/navigation";
import { signOut } from "../lib/auth-client";

export function SignOutButton() {
  const router = useRouter();

  async function handleSignOut() {
    const result = await signOut();
    if (result.error) return;
    router.replace("/login");
    router.refresh();
  }

  return (
    <button className="text-left text-danger" onClick={handleSignOut}>
      Terminar sessão
    </button>
  );
}
