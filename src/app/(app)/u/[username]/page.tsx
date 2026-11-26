import { notFound } from "next/navigation";
import { load } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { toggleFollow, updateBio } from "../../../actions";
import PostCard from "@/components/PostCard";
import { initials } from "@/lib/util";
import Link from "next/link";

export default async function Perfil({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const me = (await getUser())!, db = await load(), u = db.users.find((x) => x.username === username);
  if (!u) notFound();
  const own = u!.id === me.id, followers = db.users.filter((x) => x.following.includes(u!.id)).length;
  const posts = db.posts.filter((p) => p.authorId === u!.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const comms = db.communities.filter((c) => c.members.includes(u!.id));
  return (
    <>
      <div className="card mb-4">
        <div className="flex items-center gap-4">
          <div className="grid h-20 w-20 place-items-center rounded-full bg-brand text-2xl font-bold text-white">{initials(u!.name)}</div>
          <div className="flex-1"><h1 className="text-2xl font-bold">{u!.name}</h1><div className="text-sm text-slate-500">@{u!.username} · {u!.role === "teacher" ? "Professor" : u!.role === "admin" ? "Administrador" : "Estudante"}{u!.course && ` · ${u!.course}`}</div>
            <div className="mt-1 text-sm"><b>{followers}</b> seguidores · <b>{u!.following.length}</b> seguindo · <b>{posts.length}</b> posts</div></div>
          {!own && <div className="flex flex-col gap-2"><form action={toggleFollow.bind(null, u!.id)}><button className={me.following.includes(u!.id) ? "btn-ghost" : "btn"}>{me.following.includes(u!.id) ? "Seguindo" : "Seguir"}</button></form><Link className="btn-ghost" href={`/mensagens?with=${u!.id}`}>Mensagem</Link></div>}
        </div>
        {u!.bio && <p className="mt-3">{u!.bio}</p>}
        {comms.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{comms.map((c) => <Link key={c.id} href={`/comunidades/${c.id}`} className="tag">{c.name}</Link>)}</div>}
        {own && <form action={updateBio} className="mt-4 space-y-2"><input name="course" defaultValue={u!.course} className="input" placeholder="Curso" aria-label="Curso" /><textarea name="bio" defaultValue={u!.bio} maxLength={300} rows={2} className="input" placeholder="Sua descrição" aria-label="Descrição" /><button className="btn">Salvar perfil</button></form>}
      </div>
      {posts.length ? posts.map((p) => <PostCard key={p.id} post={p} db={db} me={me} />) : <div className="card text-slate-500">Nenhuma publicação ainda.</div>}
    </>
  );
}
