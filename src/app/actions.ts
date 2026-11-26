"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { load, mutate, uid, now, User } from "@/lib/db";
import { getUser, setSession, clearSession } from "@/lib/auth";
import { CATS } from "@/lib/util";

const s = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const refresh = () => revalidatePath("/", "layout");
const toggle = (a: string[], x: string) => { const i = a.indexOf(x); if (i > -1) a.splice(i, 1); else a.push(x); };
async function me(): Promise<User> { const u = await getUser(); if (!u) redirect("/login"); return u; }
const fail = (page: string, msg: string): never => redirect(`${page}?e=${encodeURIComponent(msg)}`);

// Limite simples de tentativas de login por e-mail (em memória, por instância).
let dummyHash: string | undefined;
const attempts = new Map<string, { n: number; until: number }>();
const MAX_TRIES = 5, LOCK_MS = 10 * 60 * 1000;
function locked(key: string) { const a = attempts.get(key); return !!a && a.n >= MAX_TRIES && a.until > Date.now(); }
function miss(key: string) {
  const a = attempts.get(key);
  attempts.set(key, a && a.until > Date.now() ? { n: a.n + 1, until: Date.now() + LOCK_MS } : { n: 1, until: Date.now() + LOCK_MS });
}

/* ---------------------------- Autenticação ---------------------------- */
export async function register(f: FormData) {
  const name = s(f, "name").slice(0, 80), email = s(f, "email").toLowerCase().slice(0, 120), pw = String(f.get("password") ?? "");
  const role = s(f, "role") === "teacher" ? "teacher" : "student";
  const course = s(f, "course").slice(0, 80);
  if (name.length < 3) fail("/register", "Informe seu nome completo.");
  if (!/^\S+@\S+\.\S+$/.test(email)) fail("/register", "E-mail inválido.");
  const domain = (process.env.ALLOWED_EMAIL_DOMAIN || "").trim().toLowerCase().replace(/^@/, "");
  if (domain && !email.endsWith("@" + domain)) fail("/register", `Use seu e-mail institucional (@${domain}).`);
  if (pw.length < 8) fail("/register", "A senha precisa ter pelo menos 8 caracteres.");
  if (pw.length > 72) fail("/register", "A senha pode ter no máximo 72 caracteres.");
  const hash = await bcrypt.hash(pw, 10);
  const admins = (process.env.ADMIN_EMAILS || "").toLowerCase().split(",").map((x) => x.trim()).filter(Boolean);
  // Tudo que depende do estado do banco acontece dentro de mutate (atômico).
  const res = await mutate((db): { error: string } | { user: User } => {
    if (db.users.some((u) => u.email === email)) return { error: "Este e-mail já está cadastrado." };
    const base = email.split("@")[0].toLowerCase().replace(/[^a-z0-9_.]/g, "").slice(0, 20) || "aluno";
    let username = base, n = 1;
    while (db.users.some((u) => u.username === username)) username = base + ++n;
    const user: User = { id: uid(), name, email, hash, username, role: admins.includes(email) ? "admin" : role, course, bio: "", following: [], createdAt: now() };
    db.users.push(user);
    return { user };
  });
  if ("error" in res) fail("/register", res.error);
  else await setSession(res.user.id);
  redirect("/");
}

export async function login(f: FormData) {
  const email = s(f, "email").toLowerCase(), pw = String(f.get("password") ?? "");
  if (locked(email)) fail("/login", "Muitas tentativas. Aguarde alguns minutos e tente novamente.");
  const u = (await load()).users.find((x) => x.email === email);
  // compara sempre, mesmo sem usuário, para não revelar se o e-mail existe pelo tempo de resposta
  const ok = await bcrypt.compare(pw, u?.hash ?? (dummyHash ??= bcrypt.hashSync("fiep-dummy", 10)));
  if (!u || !ok) { miss(email); fail("/login", "E-mail ou senha incorretos."); }
  else { attempts.delete(email); await setSession(u.id); }
  redirect("/");
}
export async function logout() { await clearSession(); redirect("/login"); }

/* ------------------------------- Feed ------------------------------- */
export async function createPost(f: FormData) {
  const u = await me(), body = s(f, "body"), communityId = s(f, "communityId") || undefined;
  const cat = s(f, "category"), category = CATS.includes(cat) ? cat : "Geral";
  if (!body || body.length > 5000) return;
  await mutate((db) => {
    if (communityId && !db.communities.find((c) => c.id === communityId)?.members.includes(u.id)) return;
    db.posts.push({ id: uid(), authorId: u.id, body, category, communityId, likes: [], createdAt: now() });
  });
  refresh();
}
export async function deletePost(id: string) {
  const u = await me();
  await mutate((db) => {
    const p = db.posts.find((x) => x.id === id);
    if (!p || (p.authorId !== u.id && u.role !== "admin")) return;
    db.posts = db.posts.filter((x) => x.id !== id);
    db.comments = db.comments.filter((c) => c.postId !== id);
  });
  refresh();
}
export async function toggleLike(id: string) {
  const u = await me();
  await mutate((db) => { const p = db.posts.find((x) => x.id === id); if (p) toggle(p.likes, u.id); });
  refresh();
}
export async function addComment(postId: string, f: FormData) {
  const u = await me(), body = s(f, "body");
  if (!body || body.length > 2000) return;
  await mutate((db) => { if (db.posts.some((p) => p.id === postId)) db.comments.push({ id: uid(), postId, authorId: u.id, body, createdAt: now() }); });
  refresh();
}

/* ---------------------------- Comunidades ---------------------------- */
export async function createCommunity(f: FormData) {
  const u = await me(), name = s(f, "name"), desc = s(f, "desc").slice(0, 200);
  if (name.length < 3 || name.length > 60) fail("/comunidades", "O nome precisa ter entre 3 e 60 caracteres.");
  const id = uid();
  const created = await mutate((db) => {
    if (db.communities.some((c) => c.name.toLowerCase() === name.toLowerCase())) return false;
    db.communities.push({ id, name, desc, createdBy: u.id, members: [u.id] });
    return true;
  });
  if (!created) fail("/comunidades", "Já existe uma comunidade com esse nome.");
  refresh(); redirect(`/comunidades/${id}`);
}
export async function toggleJoin(id: string) {
  const u = await me();
  await mutate((db) => { const c = db.communities.find((x) => x.id === id); if (c) toggle(c.members, u.id); });
  refresh();
}

/* ------------------------------ Perfil ------------------------------ */
export async function toggleFollow(userId: string) {
  const u = await me(); if (u.id === userId) return;
  await mutate((db) => {
    const mine = db.users.find((x) => x.id === u.id), target = db.users.some((x) => x.id === userId);
    if (mine && target) toggle(mine.following, userId);
  });
  refresh();
}
export async function updateBio(f: FormData) {
  const u = await me(), bio = s(f, "bio").slice(0, 300), course = s(f, "course").slice(0, 80);
  await mutate((db) => { const mine = db.users.find((x) => x.id === u.id); if (mine) { mine.bio = bio; mine.course = course; } });
  refresh();
}

/* ----------------------------- Mensagens ----------------------------- */
export async function sendMessage(toId: string, f: FormData) {
  const u = await me(), body = s(f, "body");
  if (!body || body.length > 2000 || toId === u.id) return;
  await mutate((db) => { if (db.users.some((x) => x.id === toId)) db.messages.push({ id: uid(), from: u.id, to: toId, body, createdAt: now() }); });
  refresh();
}

/* ------------------------------ Eventos ------------------------------ */
export async function createEvent(f: FormData) {
  const u = await me(), title = s(f, "title"), date = s(f, "date");
  if (title.length < 3 || title.length > 100) fail("/eventos", "O título precisa ter entre 3 e 100 caracteres.");
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(date) || Number.isNaN(new Date(date).getTime())) fail("/eventos", "Informe uma data e hora válidas.");
  const desc = s(f, "desc").slice(0, 1000), place = s(f, "place").slice(0, 100) || "A definir";
  await mutate((db) => { db.events.push({ id: uid(), title, desc, date, place, createdBy: u.id, going: [u.id] }); });
  refresh();
}
export async function toggleGoing(id: string) {
  const u = await me();
  await mutate((db) => { const e = db.events.find((x) => x.id === id); if (e) toggle(e.going, u.id); });
  refresh();
}
