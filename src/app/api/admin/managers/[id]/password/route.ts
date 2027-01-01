import { accountErrors, parsePassword } from "@/lib/auth/accounts";
import { refusal, refuseUnlessAdmin } from "@/lib/auth/admin-only";
import { createAdminClient } from "@/lib/supabase/admin";

/** Resets a manager's password (R19). Admin accounts cannot be reset here. */
export async function POST(
  request: Request,
  context: RouteContext<"/api/admin/managers/[id]/password">,
) {
  const refused = await refuseUnlessAdmin();
  if (refused) return refused;

  const { id } = await context.params;
  const { password, error: passwordError } = parsePassword(
    await request.json().catch(() => null),
  );
  if (passwordError) return refusal(400, { password: passwordError });

  const supabase = createAdminClient();
  const { data: manager, error: readError } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", id)
    .eq("role", "manager")
    .maybeSingle();
  // 22P02: the address does not hold a real id.
  if (readError && readError.code !== "22P02")
    return refusal(500, { form: readError.code });
  if (!manager) return refusal(404, { form: "NOT_FOUND" });

  const { error } = await supabase.auth.admin.updateUserById(id, { password });
  if (error) return refusal(error.status ?? 500, accountErrors(error.code));

  return Response.json({});
}
