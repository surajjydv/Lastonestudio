import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AiWorkspace } from "@/components/ai-workspace";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const token = (await cookies()).get("lastone_session")?.value;
  if (!token) redirect("/");

  const apiUrl = process.env.RUST_API_URL;
  if (!apiUrl) {
    return <main className="page-shell"><p role="alert">Admin service is not configured.</p></main>;
  }

  let response: Response;
  try {
    response = await fetch(`${apiUrl.replace(/\/+$/, "")}/api/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(5_000)
    });
  } catch {
    return <main className="page-shell"><p role="alert">Admin service is unavailable. Try again shortly.</p></main>;
  }

  if (response.status === 401 || response.status === 403) redirect("/");
  if (!response.ok) {
    return <main className="page-shell"><p role="alert">Admin access could not be verified.</p></main>;
  }

  let user: unknown;
  try {
    user = await response.json();
  } catch {
    return <main className="page-shell"><p role="alert">Admin service returned an invalid response.</p></main>;
  }
  if (typeof user !== "object" || user === null || !("role" in user) || typeof user.role !== "string") {
    return <main className="page-shell"><p role="alert">Admin service returned an invalid response.</p></main>;
  }
  if (user.role !== "OWNER" && user.role !== "ADMIN") redirect("/");

  return (
    <main className="ai-app page-shell">
      <header className="site-header">
        <a className="wordmark" href="/" aria-label="LAST ONE STUDIO home">LAST ONE <span>STUDIO</span></a>
        <span className="service-status">RESTRICTED ADMIN AREA</span>
      </header>
      <section className="hero">
        <p className="eyebrow">OWNER · ADMIN</p>
        <h1>Curriculum <em>control.</em></h1>
        <p className="hero-copy">Generate, review, and save private curriculum drafts. AI drafts are not published to students.</p>
      </section>
      <AiWorkspace adminOnly />
    </main>
  );
}
