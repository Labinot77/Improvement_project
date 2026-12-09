import PageHeader from "@/app/components/PageHeader";
import { PAGE } from "@/constants/ui";
import { SettingsContent } from "./components/SettingsContent";

// Settings normally opens as a drawer from anywhere in the app; this page is the same content,
// kept so old links (and bookmarks) to /settings still work.
export default function SettingsPage() {
  return (
    <div className={`${PAGE} max-w-3xl`}>
      <PageHeader title="Settings" subtitle="Appearance, preferences and information about the app." />
      <SettingsContent />
    </div>
  );
}
