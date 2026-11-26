import Link from "next/link";
import { load } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { createPost } from "../actions";
import PostCard, { Composer } from "@/components/PostCard";

const TABS = [["todos", "Para você"], ["seguindo", "Seguindo"], ["comunidades", "Comunidades"], ["academico", "Acadêmico"]];
export default async function Feed({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const me = (await getUser())!, db = await load(), f = (await searchParams).f ?? "todos";
  let posts = db.posts.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  if (f === "seguindo") posts = posts.filter((p) => p.authorId === me.id || me.following.includes(p.authorId));
  if (f === "comunidades") posts = posts.filter((p) => p.communityId && db.communities.find((c) => c.id === p.communityId)?.members.includes(me.id));
  if (f === "academico") posts = posts.filter((p) => ["Acadêmica", "Dúvida", "Aviso", "Projeto"].includes(p.category));
  return (
    <>
      <h1 className="mb-3 text-2xl font-bold">Olá, {me.name.split(" ")[0]} 👋</h1>
      <Composer action={createPost} />
      <div className="mb-4 flex gap-2 overflow-x-auto">
        {TABS.map(([k, l]) => <Link key={k} href={`/?f=${k}`} className={f === k ? "btn" : "btn-ghost"}>{l}</Link>)}
      </div>
      {posts.length ? posts.map((p) => <PostCard key={p.id} post={p} db={db} me={me} />) : <div className="card text-slate-500">Nada por aqui ainda. Publique algo, siga pessoas ou entre em comunidades.</div>}
    </>
  );
}
