"use client";

import {
  BookMarked, BookOpen, Library, LayoutDashboard, LogOut, Menu, Search, Settings, Target, Vault, X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { Input } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { authClient } from "@/lib/auth-client";

const GROUPS = [
  { title: null, items: [{ href: "/dashboard", label: "Tổng quan", icon: LayoutDashboard }] },
  {
    title: "Đọc sách",
    items: [
      { href: "/library", label: "Thư viện sách", icon: Library },
      { href: "/reading", label: "Đang đọc", icon: BookOpen },
      { href: "/goals", label: "Mục tiêu đọc", icon: Target },
    ],
  },
  {
    title: "Tri thức",
    items: [
      { href: "/vault", label: "Kho tri thức", icon: Vault },
    ],
  },
  { title: null, items: [{ href: "/settings", label: "Cài đặt", icon: Settings }] },
];

export function Brand() {
  return (
    <span className="flex items-center gap-2 font-serif text-xl font-semibold text-accent">
      <BookMarked aria-hidden className="size-6" />BookNest
    </span>
  );
}

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Điều hướng chính" className="space-y-5">
      {GROUPS.map((group, index) => (
        <div key={index}>
          {group.title && <p className="mb-1 px-3 text-xs font-medium text-muted">{group.title}</p>}
          <ul className="space-y-0.5">
            {group.items.map(({ href, label, icon: Icon }) => {
              const active = pathname === href || pathname.startsWith(`${href}/`);
              return (
                <li key={href}>
                  <Link
                    href={href} onClick={onNavigate} aria-current={active ? "page" : undefined}
                    className={cn(
                      "group flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm transition-colors lg:min-h-10",
                      active ? "bg-accent-soft font-semibold text-accent" : "hover:bg-sunken",
                    )}
                  >
                    <Icon aria-hidden className="size-5 shrink-0" />{label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function SignOutButton() {
  const toast = useToast();
  const [pending, setPending] = useState(false);
  return (
    <Button
      variant="ghost" className="w-full justify-start px-3" pending={pending}
      onClick={async () => {
        setPending(true);
        const signedOut = await authClient.signOut().then(({ error }) => !error, () => false);
        if (!signedOut) {
          setPending(false);
          return toast("Chưa đăng xuất được. Hãy kiểm tra mạng rồi thử lại.", "error");
        }
        // A full page load also drops cached private pages.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.assign("/login");
      }}
    >
      <LogOut aria-hidden className="size-5" />Đăng xuất
    </Button>
  );
}

export function Sidebar() {
  return (
    <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-6 overflow-y-auto border-r border-line bg-surface p-4 lg:flex">
      <Link href="/dashboard" className="px-3 pt-2"><Brand /></Link>
      <div className="flex-1"><NavLinks /></div>
      <SignOutButton />
    </aside>
  );
}

const TABS = [
  { href: "/dashboard", label: "Tổng quan", icon: LayoutDashboard },
  { href: "/library", label: "Thư viện", icon: Library },
  { href: "/reading", label: "Đang đọc", icon: BookOpen },
  { href: "/goals", label: "Mục tiêu", icon: Target },
  { href: "/vault", label: "Tri thức", icon: Vault },
];

/** The main places, one tap away under the thumb. The menu keeps the rest. */
export function TabBar() {
  const pathname = usePathname();
  return (
    <nav aria-label="Điều hướng nhanh" className="tab-bar fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul className="mx-auto grid h-16 max-w-xl grid-cols-5">
        {TABS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={href} className="min-w-0">
              <Link
                href={href} aria-current={active ? "page" : undefined}
                className={cn("flex h-full flex-col items-center justify-center gap-1 text-xs", active ? "font-semibold text-accent" : "text-muted")}
              >
                <span className={cn("grid h-7 w-12 place-items-center rounded-full transition-colors", active && "bg-accent-soft")}><Icon aria-hidden className="size-5" /></span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function MobileMenu() {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  return (
    <div
      className="lg:hidden"
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !open) return;
        setOpen(false);
        button.current?.focus();
      }}
      // The menu covers the page, so it must not stay open when Tab moves on to what is behind it.
      onBlur={(event) => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
    >
      <Button ref={button} variant="ghost" size="icon" aria-label={open ? "Đóng menu" : "Mở menu"} aria-expanded={open} aria-controls="mobile-menu" onClick={() => setOpen(!open)}>
        {open ? <X aria-hidden className="size-6" /> : <Menu aria-hidden className="size-6" />}
      </Button>
      {open && (
        <div id="mobile-menu" className="absolute inset-x-0 top-full h-[calc(100dvh-8rem-env(safe-area-inset-bottom))] space-y-5 overflow-y-auto border-t border-line bg-surface p-4">
          <NavLinks onNavigate={() => setOpen(false)} />
          <SignOutButton />
        </div>
      )}
    </div>
  );
}

function GlobalSearch() {
  const params = useSearchParams();
  const query = usePathname() === "/search" ? (params.get("q") ?? "") : "";
  return (
    <form action="/search" role="search" className="relative min-w-0 flex-1 lg:max-w-xl">
      <Search aria-hidden className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
      <Input key={query} type="search" name="q" maxLength={200} defaultValue={query} aria-label="Tìm trong toàn bộ BookNest" placeholder="Tìm sách, ghi chú, trích dẫn…" className="pl-9" />
    </form>
  );
}

export function Header({ name }: { name: string }) {
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-line bg-paper px-4 sm:px-6">
      <MobileMenu />
      <Suspense fallback={<div className="flex-1" />}><GlobalSearch /></Suspense>
      <Link href="/settings" className="ml-auto flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm transition-colors hover:bg-sunken" aria-label={`Tài khoản ${name}`}>
        <span aria-hidden className="grid size-8 place-items-center rounded-full bg-accent font-semibold text-on-accent">{Array.from(name.trim())[0]?.toUpperCase() || "?"}</span>
        <span className="hidden max-w-40 truncate sm:inline">{name}</span>
      </Link>
    </header>
  );
}
