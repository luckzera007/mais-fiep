import Link from "next/link";
import { Home, Compass, Users, MessageCircle, CalendarDays, User as UserIcon, Search, LogOut } from "lucide-react";
import { logout } from "@/app/actions";
import { User } from "@/lib/db";
import { initials } from "@/lib/util";

export default function Shell({ user, children }: { user: User; children: React.ReactNode }) {
  const nav = [
    { href: "/", label: "Início", Icon: Home },
    { href: "/explorar", label: "Explorar", Icon: Compass },
    { href: "/comunidades", label: "Comunidades", Icon: Users },
    { href: "/mensagens", label: "Mensagens", Icon: MessageCircle },
    { href: "/eventos", label: "Eventos", Icon: CalendarDays },
    { href: `/u/${user.username}`, label: "Perfil", Icon: UserIcon },
  ];
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-slate-200 bg-white/90 px-4 py-2.5 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
        <Link href="/" className="text-xl font-extrabold tracking-tight text-brand dark:text-blue-400">+FIEP</Link>
        <form action="/explorar" className="relative mx-auto flex-1 sm:max-w-md">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" aria-hidden />
          <input name="q" className="input pl-9" placeholder="Pesquisar pessoas, comunidades, eventos…" aria-label="Pesquisa global" />
        </form>
        <Link href={`/u/${user.username}`} className="hidden h-9 w-9 place-items-center rounded-full bg-brand text-sm font-bold text-white sm:grid" title={user.name}>{initials(user.name)}</Link>
        <form action={logout}><button className="btn-ghost" aria-label="Sair"><LogOut className="h-4 w-4" /></button></form>
      </header>
      <div className="mx-auto flex max-w-5xl gap-6 px-3 py-5">
        <nav aria-label="Principal" className="sticky top-20 hidden h-fit w-52 shrink-0 flex-col gap-1 md:flex">
          {nav.map(({ href, label, Icon }) => (
            <Link key={href} href={href} className="flex items-center gap-3 rounded-xl px-3 py-2.5 font-medium hover:bg-brand-light dark:hover:bg-slate-800"><Icon className="h-5 w-5 text-brand dark:text-blue-400" />{label}</Link>
          ))}
        </nav>
        <main className="min-w-0 flex-1 pb-20 md:pb-0">{children}</main>
      </div>
      <nav aria-label="Principal (mobile)" className="fixed inset-x-0 bottom-0 z-20 flex justify-around border-t border-slate-200 bg-white py-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] dark:border-slate-800 dark:bg-slate-900 md:hidden">
        {nav.map(({ href, label, Icon }) => (
          <Link key={href} href={href} className="flex flex-col items-center px-2 text-[11px] text-slate-600 dark:text-slate-300"><Icon className="h-5 w-5 text-brand dark:text-blue-400" />{label}</Link>
        ))}
      </nav>
    </div>
  );
}
