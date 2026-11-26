import { redirect } from "next/navigation";
import Shell from "@/components/Shell";
import { getUser } from "@/lib/auth";
export const dynamic = "force-dynamic";
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser();
  if (!user) redirect("/login");
  return <Shell user={user}>{children}</Shell>;
}
