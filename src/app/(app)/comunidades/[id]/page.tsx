import { notFound } from "next/navigation";
import { load } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { createPost, toggleJoin } from "../../../actions";
import PostCard, { Composer } from "@/components/PostCard";

export default async function Comunidade({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = (await getUser())!, db = await load(), c = db.communities.find((x) => x.id === id);
  if (!c) notFound();
  const j = c!.members.includes(me.id), posts = db.posts.filter((p) => p.communityId === c!.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    <>
      <div className="card mb-4 flex items-center gap-3">
        <div className="flex-1"><h1 className="text-2xl font-bold">{c!.name}</h1><p className="text-sm text-slate-500">{c!.desc}</p><span className="tag">{c!.members.length} membros</span></div>
        <form action={toggleJoin.bind(null, c!.id)}><button className={j ? "btn-ghost" : "btn"}>{j ? "Sair" : "Entrar"}</button></form>
      </div>
      {j ? <Composer action={createPost} communityId={c!.id} /> : <div className="card mb-4 text-sm text-slate-500">Entre na comunidade para publicar.</div>}
      {posts.length ? posts.map((p) => <PostCard key={p.id} post={p} db={db} me={me} />) : <div className="card text-slate-500">Ainda não há publicações aqui.</div>}
    </>
  );
}
