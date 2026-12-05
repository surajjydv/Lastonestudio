"use client";

import { useEffect, useState, type FormEvent } from "react";

type Role = "OWNER" | "ADMIN" | "STUDENT";
type User = { id: string; email: string; role: Role };
type Mode = "draft" | "tutor";
type SavedDraft = {
  id: string;
  topic: string;
  audience: string;
  draft: Record<string, unknown>;
  created_at: string;
};

function errorMessage(data: unknown): string {
  if (typeof data === "object" && data !== null && "detail" in data) {
    return String(data.detail);
  }
  return "The request failed.";
}

async function responseData(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    throw new Error("The server returned an invalid response.");
  }
}

export function AiWorkspace({ adminOnly = false }: { adminOnly?: boolean }) {
  const [user, setUser] = useState<User | null>(null);
  const [mode, setMode] = useState<Mode>("tutor");
  const [isRegistering, setIsRegistering] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [signupCode, setSignupCode] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [topic, setTopic] = useState("");
  const [audience, setAudience] = useState("");
  const [question, setQuestion] = useState("");
  const [curriculum, setCurriculum] = useState("");
  const [result, setResult] = useState("");
  const [generatedDraft, setGeneratedDraft] = useState<Record<string, unknown> | null>(null);
  const [savedDrafts, setSavedDrafts] = useState<SavedDraft[]>([]);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const isAdminRole = user?.role === "OWNER" || user?.role === "ADMIN";
  const canManageCurriculum = isAdminRole && adminOnly;

  useEffect(() => {
    void loadUser().catch((requestError) => {
      setError(requestError instanceof Error ? requestError.message : "Unable to load the session.");
    });
  }, []);

  async function loadUser() {
    const response = await fetch("/api/auth/me", { cache: "no-store" });
    if (!response.ok) return;
    const data = await responseData(response) as { id: string; email: string; role: Role };
    setUser(data);
    if (data.role === "OWNER" || data.role === "ADMIN") {
      if (!adminOnly) return;
      setMode("draft");
      void loadSavedDrafts().catch((requestError) => {
        setError(requestError instanceof Error ? requestError.message : "Unable to load saved drafts.");
      });
    }
  }

  async function loadSavedDrafts() {
    const response = await fetch("/api/curriculum/drafts", { cache: "no-store" });
    const data = await responseData(response);
    if (!response.ok) throw new Error(errorMessage(data));
    setSavedDrafts(data as SavedDraft[]);
  }

  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      const response = await fetch(isRegistering ? "/api/auth/register" : "/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, signup_code: signupCode })
      });
      const data = await responseData(response);
      if (!response.ok) throw new Error(errorMessage(data));
      const auth = data as { user: User };
      setUser(auth.user);
      setError("");
      if (auth.user.role === "OWNER" || auth.user.role === "ADMIN") {
        if (adminOnly) {
          setMode("draft");
          await loadSavedDrafts();
        }
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to sign in.");
    } finally {
      setPending(false);
    }
  }

  async function signOut() {
    setPending(true);
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error("Unable to sign out.");
      setUser(null);
      setSavedDrafts([]);
      setGeneratedDraft(null);
      setResult("");
      setMode("tutor");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to sign out.");
    } finally {
      setPending(false);
    }
  }

  async function submitAi(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    setResult("");
    setGeneratedDraft(null);
    try {
      const path = mode === "draft" ? "/api/ai/curriculum" : "/api/ai/tutor";
      const body = mode === "draft"
        ? { topic, audience, chapter_count: 3, questions_per_chapter: 3 }
        : { question, curriculum };
      const response = await fetch(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      const data = await responseData(response);
      if (!response.ok) throw new Error(errorMessage(data));
      if (mode === "draft" && typeof data === "object" && data !== null) {
        setGeneratedDraft(data as Record<string, unknown>);
        setResult(JSON.stringify(data, null, 2));
      } else if (typeof data === "object" && data !== null && "answer" in data) {
        setResult(String(data.answer));
      } else {
        setResult(JSON.stringify(data, null, 2));
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "The AI request failed.");
    } finally {
      setPending(false);
    }
  }

  async function saveDraft() {
    if (!generatedDraft) return;
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/curriculum/drafts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic, audience, draft: generatedDraft })
      });
      const data = await responseData(response);
      if (!response.ok) throw new Error(errorMessage(data));
      await loadSavedDrafts();
      setError("");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to save the draft.");
    } finally {
      setPending(false);
    }
  }

  async function createAdmin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/admin/admins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: adminEmail, password: adminPassword })
      });
      const data = await responseData(response);
      if (!response.ok) throw new Error(errorMessage(data));
      setAdminEmail("");
      setAdminPassword("");
      setError("");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to create the admin account.");
    } finally {
      setPending(false);
    }
  }

  function openDraft(draft: SavedDraft) {
    setTopic(draft.topic);
    setAudience(draft.audience);
    setGeneratedDraft(draft.draft);
    setResult(JSON.stringify(draft.draft, null, 2));
    setMode("draft");
  }

  function updateDraftJson(value: string) {
    setResult(value);
    try {
      const parsed: unknown = JSON.parse(value);
      setGeneratedDraft(
        typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)
          ? parsed as Record<string, unknown>
          : null
      );
    } catch {
      setGeneratedDraft(null);
    }
  }

  if (!user && adminOnly) {
    return (
      <section className="workspace auth-workspace" aria-labelledby="access-heading">
        <h2 id="access-heading">Admin session expired</h2>
        <p>Sign in again from the main workspace to continue.</p>
        <a className="submit-button" href="/">Return to sign in</a>
      </section>
    );
  }

  if (!user) {
    return (
      <section className="workspace auth-workspace" aria-labelledby="access-heading">
        <form className="request-form auth-form" onSubmit={submitAuth}>
          <h2 id="access-heading">{isRegistering ? "Create student account" : "Sign in"}</h2>
          <p>Admins can draft curriculum; signed-in students can use the tutor.</p>
          <label>
            Email
            <input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={254} required />
          </label>
          <label>
            Password
            <input type="password" autoComplete={isRegistering ? "new-password" : "current-password"} value={password} onChange={(event) => setPassword(event.target.value)} minLength={12} maxLength={128} required />
          </label>
          {isRegistering && (
            <label>
              Student signup code
              <input value={signupCode} onChange={(event) => setSignupCode(event.target.value)} required />
            </label>
          )}
          <button className="submit-button" type="submit" disabled={pending}>
            {pending ? "Working…" : isRegistering ? "Create student account" : "Sign in"}
          </button>
          <button className="text-button" type="button" onClick={() => setIsRegistering(!isRegistering)}>
            {isRegistering ? "Already have an account? Sign in" : "Create a student account"}
          </button>
          {error && <p className="error-message" role="alert">{error}</p>}
        </form>
      </section>
    );
  }

  return (
    <section className="workspace" aria-label="AI workspace">
      <div className="account-bar">
        <div><strong>{user.email}</strong><span>{user.role}</span></div>
        <div className="account-actions">
          {isAdminRole && !adminOnly && <a className="text-button" href="/admin">Open admin area</a>}
          <button type="button" className="text-button" onClick={signOut} disabled={pending}>Sign out</button>
        </div>
      </div>
      {user.role === "OWNER" && adminOnly && (
        <form className="admin-create-form" onSubmit={createAdmin}>
          <strong>Create an admin account</strong>
          <label>
            Admin email
            <input type="email" autoComplete="email" value={adminEmail} onChange={(event) => setAdminEmail(event.target.value)} maxLength={254} required />
          </label>
          <label>
            Temporary password
            <input type="password" autoComplete="new-password" value={adminPassword} onChange={(event) => setAdminPassword(event.target.value)} minLength={12} maxLength={128} required />
          </label>
          <button type="submit" className="submit-button" disabled={pending}>Create admin</button>
        </form>
      )}
      <div className="mode-tabs" role="tablist" aria-label="AI task">
        {canManageCurriculum && (
          <button type="button" role="tab" aria-selected={mode === "draft"} onClick={() => setMode("draft")}>
            Draft curriculum
          </button>
        )}
        <button type="button" role="tab" aria-selected={mode === "tutor"} onClick={() => setMode("tutor")}>
          Ask a tutor
        </button>
      </div>
      <div className="workspace-grid">
        <form className="request-form" onSubmit={submitAi}>
          {mode === "draft" && canManageCurriculum ? (
            <>
              <h2>Start a curriculum draft</h2>
              <label>
                Topic
                <input value={topic} onChange={(event) => setTopic(event.target.value)} minLength={3} maxLength={240} required />
              </label>
              <label>
                Learner audience
                <input value={audience} onChange={(event) => setAudience(event.target.value)} minLength={2} maxLength={240} required />
              </label>
            </>
          ) : (
            <>
              <h2>Get learning help</h2>
              <label>
                Your question
                <textarea value={question} onChange={(event) => setQuestion(event.target.value)} minLength={2} maxLength={4000} required rows={5} />
              </label>
              <label>
                Published curriculum context <span className="optional">(optional)</span>
                <textarea value={curriculum} onChange={(event) => setCurriculum(event.target.value)} maxLength={16000} rows={5} />
              </label>
            </>
          )}
          <button className="submit-button" type="submit" disabled={pending}>
            {pending ? "Working…" : mode === "draft" ? "Generate draft" : "Ask the tutor"}
          </button>
          {error && <p className="error-message" role="alert">{error}</p>}
        </form>
        <section className="result-panel" aria-live="polite">
          <h2>Response</h2>
          {canManageCurriculum && mode === "draft" && result
            ? <textarea className="draft-json-editor" aria-label="Editable curriculum draft JSON" value={result} onChange={(event) => updateDraftJson(event.target.value)} />
            : result
            ? <pre>{result}</pre>
            : <p className="empty-state">Your generated curriculum or tutoring response will appear here.</p>}
          {canManageCurriculum && mode === "draft" && result && !generatedDraft && (
            <p className="error-message" role="status">Draft JSON is invalid; correct it before saving.</p>
          )}
          {canManageCurriculum && mode === "draft" && generatedDraft && (
            <button type="button" className="submit-button" onClick={saveDraft} disabled={pending}>
              Save draft to Postgres
            </button>
          )}
          {canManageCurriculum && savedDrafts.length > 0 && (
            <div className="saved-drafts">
              <h3>Saved drafts</h3>
              {savedDrafts.map((draft) => (
                <button type="button" className="draft-link" key={draft.id} onClick={() => openDraft(draft)}>
                  {draft.topic} · {new Date(draft.created_at).toLocaleDateString()}
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </section>
  );
}
