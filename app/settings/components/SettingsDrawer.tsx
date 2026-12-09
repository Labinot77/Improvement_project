"use client";

import { Settings } from "lucide-react";
import { ModalBody, ModalHeader } from "@/app/components/Modal";
import { SettingsContent, type SettingsSection } from "./SettingsContent";

/** Settings as a drawer, so changing a preference never takes you away from where you were */
export function SettingsDrawer({ onOpenChange, section }: { open: boolean; onOpenChange: (open: boolean) => void; section?: SettingsSection }) {
  return (
    <>
      <ModalHeader icon={<Settings />} title="Settings" subtitle="Appearance, notifications and information about the app." />
      <ModalBody>
        <SettingsContent inDrawer section={section} onNavigate={() => onOpenChange(false)} />
      </ModalBody>
    </>
  );
}
