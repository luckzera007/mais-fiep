import Link from "next/link";
import { load } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { sendMessage } from "../../actions";
import { ago } from "@/lib/util";

export default async function Mensagens({ searchParams }: { searchParams: Promise<{ with?: string }> }) {
  const me = (await getUser())!, db = await load(), { with: withId } = await searchParams;
  const last = (id: string) => db.messages.filter((m) => (m.from === me.id && m.to === id) || (m.from === id && m.to === me.id));
  const people = db.users.filter((u) => u.id !== me.id).sort((a, b) => (last(b.id).at(-1)?.createdAt ?? "").localeCompare(last(a.id).at(-1)?.createdAt ?? ""));
  const other = db.users.find((u) => u.id === withId && u.id !== me.id);
  const thread = other ? last(other.id) : [];
  return (
    <>
      <h1 className="mb-3 text-2xl font-bold">Mensagens</h1>
      <div className="grid gap-3 md:grid-cols-[220px_1fr]">
        <div className="card max-h-96 space-y-1 overflow-auto p-2">
          {people.length ? people.map((u) => <Link key={u.id} href={`/mensagens?with=${u.id}`} className={`block rounded-xl px-3 py-2 text-sm ${other?.id === u.id ? "bg-brand-light font-semibold dark:bg-slate-800" : "hover:bg-slate-100 dark:hover:bg-slate-800"}`}>{u.name}<div className="truncate text-xs text-slate-500">{last(u.id).at(-1)?.body ?? "Iniciar conversa"}</div></Link>) : <p className="p-2 text-sm text-slate-500">Ainda não há outros usuários.</p>}
        </div>
        <div className="card flex min-h-80 flex-col">
          {other ? (<>
            <b className="mb-2">{other.name}</b>
            <div className="flex flex-1 flex-col gap-1.5 overflow-auto">
              {thread.length ? thread.map((m) => <div key={m.id} className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm ${m.from === me.id ? "ml-auto bg-brand text-white" : "bg-slate-100 dark:bg-slate-800"}`}>{m.body}<div className="text-[10px] opacity-60">{ago(m.createdAt)}</div></div>) : <p className="text-sm text-slate-500">Diga olá 👋</p>}
            </div>
            <form action={sendMessage.bind(null, other.id)} className="mt-3 flex gap-2"><input name="body" required maxLength={2000} className="input" placeholder="Escreva uma mensagem" aria-label="Mensagem" /><button className="btn">Enviar</button></form>
          </>) : <p className="m-auto text-sm text-slate-500">Selecione uma conversa.</p>}
        </div>
      </div>
    </>
  );
}
