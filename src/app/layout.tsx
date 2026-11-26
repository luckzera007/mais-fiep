import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "+FIEP", description: "Rede social educacional do Sistema FIEP" };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="pt-BR"><body>{children}</body></html>);
}
