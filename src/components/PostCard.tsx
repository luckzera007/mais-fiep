import Link from "next/link";
import { Heart, Trash2 } from "lucide-react";
import { DB, Post, User } from "@/lib/db";
import { addComment, deletePost, toggleLike } from "@/app/actions";
import { ago, initials, CATS } from "@/lib/util";

export function Composer({ action, communityId }: { action: (f: FormData) => Promise<void>; communityId?: string }) {
  return (
    <form action={action} className="card mb-4">
      {communityId && <input type="hidden" name="communityId" value={communityId} />}
      <textarea name="body" required maxLength={5000} rows={3} className="input" placeholder="Compartilhe algo com a comunidade…" aria-label="Nova publicação" />
      <div className="mt-2 flex items-center gap-2">
        <select name="category" className="input w-auto" aria-label="Categoria">
          {CATS.map((c) => <option key={c}>{c}</option>)}
        </select>
        <button className="btn ml-auto">Publicar</button>
      </div>
    </form>
  );
}

export default function PostCard({ post, db, me }: { post: Post; db: DB; me: User }) {
  const author = db.users.find((u) => u.id === post.authorId);
  const comm = post.communityId ? db.communities.find((c) => c.id === post.communityId) : null;
  const comments = db.comments.filter((c) => c.postId === post.id);
  const liked = post.likes.includes(me.id);
  return (
    <article className="card mb-3">
      <div className="flex items-center gap-3">
        <div className="grid h-10 w-10 place-items-center rounded-full bg-brand font-bold text-white">{initials(author?.name ?? "?")}</div>
        <div className="min-w-0">
          <Link href={`/u/${author?.username}`} className="font-semibold hover:underline">{author?.name ?? "Usuário removido"}</Link>
          <div className="text-xs text-slate-500">há {ago(post.createdAt)}{comm && <> · em <Link className="hover:underline" href={`/comunidades/${comm.id}`}>{comm.name}</Link></>}</div>
        </div>
        <span className="tag ml-auto">{post.category}</span>
      </div>
      <p className="mt-3 whitespace-pre-wrap break-words">{post.body}</p>
      <div className="mt-3 flex items-center gap-2">
        <form action={toggleLike.bind(null, post.id)}>
          <button className={liked ? "btn" : "btn-ghost"} aria-pressed={liked}><Heart className="h-4 w-4" fill={liked ? "currentColor" : "none"} />{post.likes.length}</button>
        </form>
        {(post.authorId === me.id || me.role === "admin") && (
          <form action={deletePost.bind(null, post.id)} className="ml-auto"><button className="btn-ghost" aria-label="Excluir publicação"><Trash2 className="h-4 w-4" /></button></form>
        )}
      </div>
      {comments.map((c) => {
        const a = db.users.find((u) => u.id === c.authorId);
        return <div key={c.id} className="mt-2 rounded-xl bg-slate-100 px-3 py-2 text-sm dark:bg-slate-800"><b>{a?.name}</b> <span className="text-xs text-slate-500">há {ago(c.createdAt)}</span><br />{c.body}</div>;
      })}
      <form action={addComment.bind(null, post.id)} className="mt-3 flex gap-2">
        <input name="body" required maxLength={2000} className="input" placeholder="Comentar…" aria-label="Comentário" />
        <button className="btn">Enviar</button>
      </form>
    </article>
  );
}
