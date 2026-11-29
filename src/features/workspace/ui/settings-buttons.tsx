import { Settings, Wrench } from "lucide-react";

type SettingsButtonsProps = {
  openOptions?: () => void;
  openChromeDetails?: () => void;
};

export function SettingsButtons({
  openOptions,
  openChromeDetails,
}: SettingsButtonsProps) {
  return (
    <>
      <button
        type="button"
        className="workspace-icon-button"
        aria-label="Options"
        title="Options"
        onClick={openOptions}
      >
        <Settings aria-hidden="true" />
      </button>
      <button
        type="button"
        className="workspace-icon-button"
        aria-label="Chrome extension details"
        title="Chrome extension details"
        onClick={openChromeDetails}
      >
        <Wrench aria-hidden="true" />
      </button>
    </>
  );
}
