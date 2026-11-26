import Link from "next/link";
import { load } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { createCommunity, toggleJoin } from "../../actions";

export default async function Comunidades({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  const { e: err } = await searchParams;
  const me = (await getUser())!, db = await load();
  return (
    <>
      <h1 className="mb-3 text-2xl font-bold">Comunidades</h1>
      {err && <p role="alert" className="mb-3 rounded-xl bg-red-100 px-3 py-2 text-sm text-red-700">{err}</p>}
      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        {db.communities.map((c) => { const j = c.members.includes(me.id); return (
          <div key={c.id} className="card flex flex-col gap-2">
            <Link href={`/comunidades/${c.id}`} className="font-semibold hover:underline">{c.name}</Link>
            <p className="flex-1 text-sm text-slate-500">{c.desc || "Sem descrição."}</p>
            <div className="flex items-center"><span className="tag">{c.members.length} membros</span>
              <form action={toggleJoin.bind(null, c.id)} className="ml-auto"><button className={j ? "btn-ghost" : "btn"}>{j ? "Sair" : "Entrar"}</button></form></div>
          </div>); })}
      </div>
      <form action={createCommunity} className="card space-y-2">
        <h2 className="font-semibold">Criar comunidade</h2>
        <input name="name" required minLength={3} maxLength={60} className="input" placeholder="Nome" aria-label="Nome" />
        <input name="desc" maxLength={200} className="input" placeholder="Descrição" aria-label="Descrição" />
        <button className="btn">Criar</button>
      </form>
    </>
  );
}
