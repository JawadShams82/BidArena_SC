# BidArena_SC: Create the first admin

Only the project owner does this, by hand. Nobody can sign up in the app, and the app cannot create its own first admin.

Do it once in each Supabase project:

- **Staging:** lets you test the login on a PR's preview.
- **Production:** the real site. Do this after the PR for T05 is merged and **Deploy** is green, because the `profiles` table does not exist there before that.

Use a different password for each. Never put a password in chat, an issue, a PR or a file in this project.

## 1. Create the login

1. Open the [Supabase dashboard](https://supabase.com/dashboard) and choose the project.
2. In the left menu, open **Authentication**, then **Users**.
3. Click **Add user**, then **Create new user**.
4. Enter your email and a long password that you use nowhere else. Save it in a password manager.
5. Tick **Auto Confirm User**, so no confirmation email is needed.
6. Click **Create user**.

## 2. Give it the admin role

1. In the left menu, open **SQL Editor** and start a new query.
2. Paste this. Change only the email, and the name if you like.

   ```sql
   insert into public.profiles (id, display_name, role)
   select id, 'Admin', 'admin'
   from auth.users
   where email = lower('you@example.com')
   returning display_name, role;
   ```

3. Click **Run**. One row with `admin` should appear.

| You see | What it means |
|---|---|
| No rows | The email does not match the user from step 1. Check the spelling. |
| `duplicate key` | This user already has a role. Nothing changed. |
| `relation "public.profiles" does not exist` | The T05 database change has not reached this project yet. |

## 3. Check it

1. Open `/login` on the matching site: the PR's preview for staging, or the live site for production.
2. Log in. You should see **Auctions**.
3. Click **Log out**. You should be back at the login page.

## A test manager, for staging only

To see what a manager sees before T08 adds the account form, repeat steps 1 and 2 on **staging** with an invented address such as `manager@example.com`, and use `'Test Manager', 'manager'` in place of `'Admin', 'admin'`.
