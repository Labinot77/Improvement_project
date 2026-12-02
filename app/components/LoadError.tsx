import { AlertCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

// Shown when a page's data fails to load
export default function LoadError({ what, error }: { what: string; error: string }) {
  return (
    <Alert variant="destructive">
      <AlertCircle />
      <AlertTitle>Couldn&apos;t load your {what}</AlertTitle>
      <AlertDescription>{error}</AlertDescription>
    </Alert>
  );
}
