import Link from "next/link";
export default function AuthForm({ title, action, error, register }: { title: string; action: (f: FormData) => Promise<void>; error?: string; register?: boolean }) {
  return (
    <div className="grid min-h-screen place-items-center bg-gradient-to-br from-brand-dark to-brand p-4">
      <form action={action} className="card w-full max-w-sm space-y-3 p-6">
        <div className="text-3xl font-extrabold text-brand dark:text-blue-400">+FIEP</div>
        <p className="text-sm text-slate-500">Conexão, educação e comunidade em um só lugar.</p>
        <h1 className="text-lg font-bold">{title}</h1>
        {error && <p role="alert" className="rounded-xl bg-red-100 px-3 py-2 text-sm text-red-700">{error}</p>}
        {register && <input name="name" required minLength={3} autoComplete="name" className="input" placeholder="Nome completo" aria-label="Nome completo" />}
        <input name="email" type="email" required autoComplete="email" className="input" placeholder="E-mail institucional" aria-label="E-mail" />
        <input name="password" type="password" required minLength={register ? 8 : 1} autoComplete={register ? "new-password" : "current-password"} className="input" placeholder="Senha" aria-label="Senha" />
        {register && (<>
          <input name="course" className="input" placeholder="Curso (ex.: Mecatrônica)" aria-label="Curso" />
          <select name="role" className="input" aria-label="Tipo de usuário"><option value="student">Estudante</option><option value="teacher">Professor</option></select>
        </>)}
        <button className="btn w-full">{register ? "Criar conta" : "Entrar"}</button>
        <p className="text-center text-sm">{register ? <>Já tem conta? <Link className="text-brand underline" href="/login">Entrar</Link></> : <>Novo por aqui? <Link className="text-brand underline" href="/register">Criar conta</Link></>}</p>
      </form>
    </div>
  );
}
