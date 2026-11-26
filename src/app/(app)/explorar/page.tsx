import Link from "next/link";
import { load } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { toggleFollow } from "../../actions";
import PostCard from "@/components/PostCard";

export default async function Explorar({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const raw = ((await searchParams).q ?? "").trim();
  const me = (await getUser())!, db = await load(), q = raw.toLowerCase();
  const m = (...t: string[]) => !q || t.join(" ").toLowerCase().includes(q);
  const users = db.users.filter((u) => u.id !== me.id && m(u.name, u.username, u.course));
  const comms = db.communities.filter((c) => m(c.name, c.desc));
  const evs = db.events.filter((e) => m(e.title, e.desc, e.place));
  const posts = db.posts.filter((p) => m(p.body, p.category)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const empty = !users.length && !comms.length && !evs.length && !posts.length;
  return (
    <>
      <h1 className="mb-3 text-2xl font-bold">{q ? `Resultados para “${raw}”` : "Explorar"}</h1>
      {empty && <div className="card text-slate-500">Nenhum resultado encontrado.</div>}
      {users.length > 0 && <><h2 className="mb-2 font-semibold">Pessoas</h2><div className="mb-4 grid gap-3 sm:grid-cols-2">{users.map((u) => (
        <div key={u.id} className="card flex items-center gap-3"><div className="min-w-0 flex-1"><Link href={`/u/${u.username}`} className="font-semibold hover:underline">{u.name}</Link><div className="truncate text-xs text-slate-500">{u.course || (u.role === "teacher" ? "Professor" : "Estudante")}</div></div>
          <form action={toggleFollow.bind(null, u.id)}><button className={me.following.includes(u.id) ? "btn-ghost" : "btn"}>{me.following.includes(u.id) ? "Seguindo" : "Seguir"}</button></form></div>))}</div></>}
      {comms.length > 0 && <><h2 className="mb-2 font-semibold">Comunidades</h2><div className="mb-4 grid gap-3 sm:grid-cols-2">{comms.map((c) => (
        <Link key={c.id} href={`/comunidades/${c.id}`} className="card hover:border-brand"><b>{c.name}</b><p className="text-sm text-slate-500">{c.desc}</p><span className="tag">{c.members.length} membros</span></Link>))}</div></>}
      {evs.length > 0 && <><h2 className="mb-2 font-semibold">Eventos</h2><div className="mb-4 grid gap-3 sm:grid-cols-2">{evs.map((e) => (
        <Link key={e.id} href="/eventos" className="card hover:border-brand"><b>{e.title}</b><p className="text-sm text-slate-500">{e.date.replace("T", " ")} · {e.place}</p></Link>))}</div></>}
      {posts.length > 0 && <><h2 className="mb-2 font-semibold">Publicações</h2>{posts.map((p) => <PostCard key={p.id} post={p} db={db} me={me} />)}</>}
    </>
  );
}
