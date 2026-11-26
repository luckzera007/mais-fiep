import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { load, User } from "./db";

const NAME = "fiep_session";
const DEV_SECRET = "dev-only-secret-change-me-please-32chars";

// A chave é validada sob demanda (e não na importação) para não quebrar o `next build`.
function secretKey() {
  const s = process.env.AUTH_SECRET;
  if (process.env.NODE_ENV === "production" && (!s || s.length < 32 || s.startsWith("troque-"))) {
    throw new Error("Defina AUTH_SECRET (mínimo 32 caracteres aleatórios) nas variáveis de ambiente de produção.");
  }
  return new TextEncoder().encode(s || DEV_SECRET);
}

export async function setSession(userId: string) {
  const token = await new SignJWT({ uid: userId }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("7d").sign(secretKey());
  (await cookies()).set(NAME, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 7 });
}
export async function clearSession() { (await cookies()).delete(NAME); }

export async function getUser(): Promise<User | null> {
  const t = (await cookies()).get(NAME)?.value;
  if (!t) return null;
  try {
    const { payload } = await jwtVerify(t, secretKey(), { algorithms: ["HS256"] });
    return (await load()).users.find((u) => u.id === payload.uid) ?? null;
  } catch { return null; }
}
