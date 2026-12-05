import type { Metadata } from "next";
import { AiWorkspace } from "@/components/ai-workspace";

export const metadata: Metadata = {
  title: "AI Learning Workspace | LAST ONE STUDIO",
  description: "Ask a tutor about your learning material."
};

export default function LearningPage() {
  return (
    <main className="ai-app page-shell">
      <header className="site-header">
        <a className="wordmark" href="/" aria-label="LAST ONE STUDIO home">LAST ONE <span>STUDIO</span></a>
        <nav className="primary-nav" aria-label="Workspace navigation">
          <a href="/">All studio pages</a>
          <a href="/admin">Admin</a>
        </nav>
      </header>
      <section className="hero">
        <p className="eyebrow">AI LEARNING WORKSPACE</p>
        <h1>Learn the craft. <em>Ask anything.</em></h1>
        <p className="hero-copy">Sign in to ask the tutor about the curriculum. Administrators can draft learning content in the admin area.</p>
      </section>
      <AiWorkspace />
    </main>
  );
}
