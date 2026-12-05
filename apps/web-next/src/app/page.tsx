import { LegacyPage } from "@/components/legacy-page";
import { loadLegacyPage } from "@/lib/legacy-pages";

export default async function Home() {
  const page = await loadLegacyPage("index.html");
  return <LegacyPage {...page} />;
}
