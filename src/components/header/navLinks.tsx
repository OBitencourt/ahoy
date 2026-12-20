"use client";

import { useAlerts } from "@/src/features/sharing/notifications";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/explorar", label: "Explorar", icon: null },
  {
    href: "/explorar#pesquisa-objeto",
    label: "Pesquisar",
    icon: "/assets/search.svg",
  },
  {
    href: "/mensagens",
    label: "Mensagens",
    icon: "/assets/message-circle.svg",
  },
];

export default function NavLinks() {
  const { messageCount } = useAlerts();
  const pathname = usePathname();

  return (
    <nav
      className="main-nav flex h-full items-center gap-1 sm:gap-8"
      aria-label="Principal"
    >
      {links.map(({ href, label, icon }) => {
        const route = href.split("#")[0];
        const active = href.includes("#")
          ? pathname === route && false
          : pathname === route || pathname.startsWith(`${route}/`);

        return (
          <Link
            onClick={() => {
              if (href.includes("#"))
                document.getElementById("pesquisa-objeto")?.focus();
            }}
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`relative flex h-full items-center gap-1 text-xs sm:text-sm sm:gap-2 ${
              active
                ? "font-bold text-navy after:absolute after:bottom-0 after:left-0 after:h-0.75 after:w-full after:rounded-sm after:bg-teal after:content-['']"
                : "font-medium text-muted hover:text-navy"
            }`}
          >
            {icon && (
              <Image
                className="hidden min-[400px]:block"
                src={icon}
                width={20}
                height={20}
                alt=""
              />
            )}
            <span>{label}</span>
            {href === "/mensagens" && messageCount > 0 && (
              <b
                aria-label={messageCount + " mensagens por ler"}
                className="rounded-full bg-navy text-white text-xs px-1.5 py-0.5"
              >
                {messageCount > 99 ? "99+" : messageCount}
              </b>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
