import { accountErrors, parseAccount } from "@/lib/auth/accounts";
import { refusal, refuseUnlessAdmin } from "@/lib/auth/admin-only";
import { createAdminClient } from "@/lib/supabase/admin";

/** Creates a manager account (R19). */
export async function POST(request: Request) {
  const refused = await refuseUnlessAdmin();
  if (refused) return refused;

  const { displayName, email, password, errors } = parseAccount(
    await request.json().catch(() => null),
  );
  if (Object.keys(errors).length > 0) return refusal(400, errors);

  const supabase = createAdminClient();
  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password,
    // The admin passes the password on, so no confirmation email is sent.
    email_confirm: true,
  });
  if (error) return refusal(error.status ?? 500, accountErrors(error.code));

  // The role is fixed here. It is never read from the request.
  const { error: profileError } = await supabase
    .from("profiles")
    .insert({ id: data.user.id, display_name: displayName, role: "manager" });
  if (profileError) {
    // Without a role the account is useless and would block the email address.
    await supabase.auth.admin.deleteUser(data.user.id);
    return refusal(500, { form: profileError.code });
  }

  return Response.json({ id: data.user.id }, { status: 201 });
}
