import Link from "next/link";
export default function NotFound() {
  return (
    <div className="grid min-h-screen place-items-center p-4">
      <div className="card max-w-sm text-center">
        <div className="text-4xl font-extrabold text-brand dark:text-blue-400">404</div>
        <p className="mt-2 text-slate-500">Página não encontrada.</p>
        <Link href="/" className="btn mt-4">Voltar ao início</Link>
      </div>
    </div>
  );
}
