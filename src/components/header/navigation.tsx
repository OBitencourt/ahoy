import Menus from "./menus";
import Image from "next/image";
import MediaImage from "@/src/components/mediaImage";
import Link from "next/link";
import { Suspense } from "react";
import { session, profileFor } from "@/src/server/store";
import NavLinks from "./navLinks";
import { SignOutButton } from "../logoutButton";
import Notifications from "@/src/features/sharing/notifications";
async function AccountArea() {
  const viewer = await session();
  if (!viewer)
    return (
      <Link className="secondary" href="/login">
        Entrar
      </Link>
    );
  const profile = await profileFor(viewer.user.id);
  const photo = profile?.avatar || viewer.user.image;
  return (
    <>
      <Notifications key={viewer.user.id} compact />
      <details className="menu">
        <summary aria-label="Menu da conta">
          {photo ? (
            <MediaImage
              src={photo}
              width={40}
              height={40}
              alt=""
              className="size-10 rounded-full object-cover"
            />
          ) : (
            <span className="avatar">
              {(profile?.name || viewer.user.name).slice(0, 1)}
            </span>
          )}
          <Image src="/assets/chevron-down.svg" width={16} height={16} alt="" />
        </summary>
        <div className="dropdown">
          {[
            ["/perfil", "A minha conta"],
            ["/meus-artefactos", "Os meus artefactos"],
            ["/favoritos", "Os meus favoritos"],
            ["/partilhas", "As minhas partilhas"],
            ["/grupos", "Os meus grupos"],
            ["/utilizadores/" + viewer.user.id, "O meu perfil público"],
          ].map(([href, label]) => (
            <Link href={href} key={href}>
              {label}
            </Link>
          ))}
          <SignOutButton />
        </div>
      </details>
    </>
  );
}
export default function Navigation() {
  return (
    <header className="top">
      <div className="top-inner">
        <Link href="/explorar" className="brand" aria-label="Ahoy">
          <Image src="/assets/logo.svg" width={54} height={48} alt="" />
          <span>Ahoy</span>
        </Link>
        <Suspense fallback={<nav className="main-nav" />}>
          <NavLinks />
          <Menus />
        </Suspense>
        <div className="nav-actions">
          <Link href="/publicar" className="primary">
            <Image src="/assets/plus.svg" width={18} height={18} alt="" />
            Publicar
          </Link>
          <Suspense fallback={<span className="size-10" />}>
            <AccountArea />
          </Suspense>
        </div>
      </div>
    </header>
  );
}
