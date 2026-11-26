"use client";
export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="grid min-h-screen place-items-center p-4">
      <div className="card max-w-sm text-center">
        <h1 className="text-lg font-bold">Algo deu errado</h1>
        <p className="mt-2 text-sm text-slate-500">Não foi possível concluir a ação. Tente novamente em instantes.</p>
        <button onClick={reset} className="btn mt-4">Tentar novamente</button>
      </div>
    </div>
  );
}
