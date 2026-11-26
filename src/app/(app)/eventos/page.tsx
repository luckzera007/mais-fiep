import { load } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { createEvent, toggleGoing } from "../../actions";

export default async function Eventos({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  const { e: err } = await searchParams;
  const me = (await getUser())!, db = await load(), evs = db.events.slice().sort((a, b) => a.date.localeCompare(b.date));
  return (
    <>
      <h1 className="mb-3 text-2xl font-bold">Eventos</h1>
      {err && <p role="alert" className="mb-3 rounded-xl bg-red-100 px-3 py-2 text-sm text-red-700">{err}</p>}
      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        {evs.length ? evs.map((e) => { const g = e.going.includes(me.id); return (
          <div key={e.id} className="card flex flex-col gap-1"><b>{e.title}</b><div className="text-sm text-slate-500">📅 {e.date.replace("T", " às ")} · 📍 {e.place}</div>{e.desc && <p className="text-sm">{e.desc}</p>}
            <div className="mt-2 flex items-center"><span className="tag">{e.going.length} confirmados</span><form action={toggleGoing.bind(null, e.id)} className="ml-auto"><button className={g ? "btn-ghost" : "btn"}>{g ? "✓ Participando" : "Participar"}</button></form></div></div>); }) : <div className="card text-slate-500 sm:col-span-2">Nenhum evento ainda. Crie o primeiro!</div>}
      </div>
      <form action={createEvent} className="card space-y-2">
        <h2 className="font-semibold">Criar evento</h2>
        <input name="title" required minLength={3} className="input" placeholder="Título" aria-label="Título" />
        <div className="flex gap-2"><input name="date" type="datetime-local" required className="input" aria-label="Data e hora" /><input name="place" className="input" placeholder="Local" aria-label="Local" /></div>
        <textarea name="desc" rows={2} className="input" placeholder="Descrição" aria-label="Descrição" />
        <button className="btn">Criar evento</button>
      </form>
    </>
  );
}
