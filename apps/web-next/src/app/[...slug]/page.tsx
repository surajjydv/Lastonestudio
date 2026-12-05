import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LegacyPage } from "@/components/legacy-page";
import { loadLegacyPage, loadLegacyMetadata } from "@/lib/legacy-pages";

type RouteProps = { params: Promise<{ slug: string[] }> };

export async function generateMetadata({ params }: RouteProps): Promise<Metadata> {
  const { slug } = await params;
  const filename = slug.join("/");
  try {
    const metadata = await loadLegacyMetadata(filename);
    return {
      title: metadata.title,
      description: metadata.description,
      robots: { index: true, follow: true }
    };
  } catch {
    return { title: "LAST ONE STUDIO" };
  }
}

export default async function LegacyRoute({ params }: RouteProps) {
  const { slug } = await params;
  const filename = slug.join("/");
  try {
    const page = await loadLegacyPage(filename);
    return <LegacyPage {...page} />;
  } catch {
    notFound();
  }
}
