// Persistência do +FIEP.
//
// Dois modos, escolhidos automaticamente:
//  - DATABASE_URL definido  -> PostgreSQL (use em produção / Vercel / Supabase / Neon).
//    O estado da aplicação fica em uma linha JSONB da tabela `app_state`
//    (criada automaticamente) e cada escrita roda em transação com lock de linha.
//  - sem DATABASE_URL       -> arquivo JSON em DATA_DIR (padrão ./data). Ideal para
//    desenvolvimento local ou servidor próprio com disco persistente (Docker + volume).
//
// Toda escrita passa por `mutate()`, que serializa as operações (sem perda de dados
// em requisições simultâneas) e grava de forma atômica.
import fs from "fs";
import path from "path";
import { randomUUID } from "crypto";

export type User = { id: string; name: string; email: string; hash: string; username: string; role: "student" | "teacher" | "admin"; course: string; bio: string; following: string[]; createdAt: string };
export type Post = { id: string; authorId: string; body: string; category: string; communityId?: string; likes: string[]; createdAt: string };
export type Comment = { id: string; postId: string; authorId: string; body: string; createdAt: string };
export type Community = { id: string; name: string; desc: string; createdBy: string; members: string[] };
export type Ev = { id: string; title: string; desc: string; date: string; place: string; createdBy: string; going: string[] };
export type Msg = { id: string; from: string; to: string; body: string; createdAt: string };
export type DB = { users: User[]; posts: Post[]; comments: Comment[]; communities: Community[]; events: Ev[]; messages: Msg[] };

export const uid = () => randomUUID();
export const now = () => new Date().toISOString();

function seed(): DB {
  const c = (name: string, desc: string): Community => ({ id: uid(), name, desc, createdBy: "system", members: [] });
  return {
    users: [], posts: [], comments: [], events: [], messages: [],
    communities: [
      c("Programação", "Código, desafios e dicas para quem está começando."),
      c("Robótica", "Projetos, kits e competições."),
      c("Inteligência Artificial", "Estudos e experimentos com IA."),
      c("Empreendedorismo", "Ideias, pitch e negócios de estudantes."),
      c("Design", "UI, identidade visual e criatividade."),
    ],
  };
}

// Garante que arquivos antigos/parciais tenham todas as coleções.
function normalize(d: Partial<DB>): DB {
  return {
    users: d.users ?? [], posts: d.posts ?? [], comments: d.comments ?? [],
    communities: d.communities ?? [], events: d.events ?? [], messages: d.messages ?? [],
  };
}

interface Store {
  read(): Promise<DB>;
  mutate<T>(fn: (db: DB) => T): Promise<T>;
}

/* ------------------------- Arquivo JSON ------------------------- */
function fileStore(): Store {
  const dir = process.env.DATA_DIR || path.join(process.cwd(), "data");
  const file = path.join(dir, "db.json");
  let chain: Promise<unknown> = Promise.resolve();

  const readFile = async (): Promise<DB> => {
    let raw: string;
    try { raw = await fs.promises.readFile(file, "utf8"); }
    catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") { const d = seed(); await writeFile(d); return d; }
      throw e;
    }
    // Nunca recria o banco se o arquivo existir mas estiver ilegível: isso apagaria os dados.
    try { return normalize(JSON.parse(raw)); }
    catch { throw new Error(`Arquivo de dados corrompido: ${file}. Restaure um backup ou remova-o manualmente.`); }
  };
  const writeFile = async (d: DB) => {
    await fs.promises.mkdir(dir, { recursive: true });
    const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
    await fs.promises.writeFile(tmp, JSON.stringify(d, null, 2));
    await fs.promises.rename(tmp, file); // atômico
  };

  return {
    read: readFile,
    mutate<T>(fn: (db: DB) => T): Promise<T> {
      const run = chain.then(async () => { const d = await readFile(); const r = fn(d); await writeFile(d); return r; });
      chain = run.catch(() => undefined); // um erro não trava a fila
      return run;
    },
  };
}

/* ------------------------- PostgreSQL ------------------------- */
function pgStore(url: string): Store {
  type Pool = import("pg").Pool;
  let pool: Pool | null = null;
  let ready: Promise<Pool> | null = null;

  const init = (): Promise<Pool> => (ready ??= (async () => {
    const { Pool } = await import("pg");
    const p = new Pool({ connectionString: url, max: 5 });
    await p.query("CREATE TABLE IF NOT EXISTS app_state (id int PRIMARY KEY, data jsonb NOT NULL)");
    await p.query("INSERT INTO app_state (id, data) VALUES (1, $1) ON CONFLICT (id) DO NOTHING", [JSON.stringify(seed())]);
    pool = p;
    return p;
  })().catch((e) => { ready = null; throw e; }));

  return {
    async read() {
      const p = pool ?? (await init());
      const r = await p.query("SELECT data FROM app_state WHERE id = 1");
      return normalize(r.rows[0].data);
    },
    async mutate<T>(fn: (db: DB) => T): Promise<T> {
      const p = pool ?? (await init());
      const c = await p.connect();
      try {
        await c.query("BEGIN");
        const r = await c.query("SELECT data FROM app_state WHERE id = 1 FOR UPDATE");
        const d = normalize(r.rows[0].data);
        const out = fn(d);
        await c.query("UPDATE app_state SET data = $1 WHERE id = 1", [JSON.stringify(d)]);
        await c.query("COMMIT");
        return out;
      } catch (e) {
        await c.query("ROLLBACK").catch(() => undefined);
        throw e;
      } finally { c.release(); }
    },
  };
}

// Reutiliza a instância entre recarregamentos do modo dev.
const g = globalThis as unknown as { __fiepStore?: Store };
const store = (): Store => (g.__fiepStore ??= process.env.DATABASE_URL ? pgStore(process.env.DATABASE_URL) : fileStore());

/** Lê o estado atual (somente leitura: não persista alterações feitas no objeto retornado). */
export const load = (): Promise<DB> => store().read();
/** Aplica uma alteração de forma serializada e persistente. `fn` deve ser síncrona. */
export const mutate = <T>(fn: (db: DB) => T): Promise<T> => store().mutate(fn);
