"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Mic, LayoutDashboard } from "lucide-react";

export function NavBar() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-50 border-b border-neutral-200 dark:border-neutral-800 bg-white/90 dark:bg-neutral-950/90 backdrop-blur-md">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-2 group">
          <span className="flex items-center justify-center w-7 h-7 rounded-lg bg-violet-600 text-white shadow-sm group-hover:bg-violet-700 transition-colors">
            <Mic size={14} strokeWidth={2.5} />
          </span>
          <span className="font-semibold text-sm text-neutral-900 dark:text-neutral-100 tracking-tight">
            HinglishSTT
          </span>
        </Link>

        {/* Nav pills */}
        <nav className="flex items-center gap-1 bg-neutral-100 dark:bg-neutral-900 rounded-lg p-1">
          <NavLink href="/" label="Record" icon={Mic} active={pathname === "/"} />
          <NavLink href="/dashboard" label="Dashboard" icon={LayoutDashboard} active={pathname === "/dashboard"} />
        </nav>
      </div>
    </header>
  );
}

function NavLink({
  href,
  label,
  icon: Icon,
  active,
}: {
  href: string;
  label: string;
  icon: React.ElementType;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
        active
          ? "bg-white dark:bg-neutral-800 text-violet-700 dark:text-violet-400 shadow-sm"
          : "text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100"
      }`}
    >
      <Icon size={13} strokeWidth={2} />
      {label}
    </Link>
  );
}
