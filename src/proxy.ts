import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Request-time gate for existing browser sessions. Database RLS and Storage rules remain the
 * security boundary; this redirect is an additional early check, not a substitute for them.
 */
export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
  if (!/^https:\/\//.test(url) || !anonKey || /placeholder/i.test(`${url} ${anonKey}`)) return NextResponse.next();

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookies) {
        cookies.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookies.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  const { data: { user } } = await supabase.auth.getUser();
  const redirect = (path: string) => {
    const destination = NextResponse.redirect(new URL(path, request.url));
    response.cookies.getAll().forEach((cookie) => destination.cookies.set(cookie));
    return destination;
  };
  if (!user) return redirect("/auth/teacher/login");

  if (request.nextUrl.pathname.startsWith("/teacher")) {
    let { data: teacher, error } = await supabase.from("teachers").select("id,is_disabled").eq("user_id", user.id).maybeSingle();
    if (!teacher && !error && user.email) {
      const fallback = await supabase.from("teachers").select("id,is_disabled").ilike("email", user.email).maybeSingle();
      teacher = fallback.data;
      error = fallback.error;
    }
    // Fail closed on an explicit disabled record or a failed status lookup. This avoids turning
    // a temporary DB read error into an authorization bypass.
    if (error || !teacher || teacher.is_disabled === true) {
      await supabase.auth.signOut({ scope: "global" });
      return redirect(`/auth/teacher/login?disabled=${teacher?.is_disabled === true ? "1" : "0"}`);
    }
  }

  if (request.nextUrl.pathname.startsWith("/admin")) {
    const { data: admin, error } = await supabase.from("admins").select("id,is_super_admin").eq("user_id", user.id).maybeSingle();
    if (error || !admin) return redirect("/auth/admin/login?forbidden=1");
  }
  return response;
}

export const config = { matcher: ["/admin/:path*", "/teacher/:path*"] };
