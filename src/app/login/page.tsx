import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Card } from "@/components/ui/card";
import { getProfile, homeFor } from "@/lib/auth/profile";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Log in | BidArena_SC" };

export default async function LoginPage() {
  const profile = await getProfile();
  if (profile) redirect(homeFor[profile.role]);

  return (
    <main className="mx-auto flex max-w-120 flex-col gap-6 p-4 md:p-6">
      <h1 className="type-h1">Log in</h1>
      <Card>
        <LoginForm />
      </Card>
      <p className="type-label text-text-muted">
        For admins and team managers. The admin creates your account.
      </p>
    </main>
  );
}
