type SettingsButtonsProps = {
  optionsLabel?: string;
  openOptions?: () => void;
  openChromeDetails?: () => void;
};

export function SettingsButtons({
  optionsLabel = "Options",
  openOptions,
  openChromeDetails,
}: SettingsButtonsProps) {
  return (
    <>
      <button
        type="button"
        className="workspace-icon-button"
        aria-label={optionsLabel}
        title={optionsLabel}
        onClick={openOptions}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="m10 2-.6 2.8-2 .9-2.5-1.5-2.6 2.6 1.6 2.4-.9 2L.3 12l.5 3.6 2.9.2 1.1 1.9-1.1 2.7 3 2.1 2.2-1.9 2.2.5 1.2 2.6 3.6-.8-.1-2.9 1.7-1.4 2.8.8 1.8-3.2-2.2-2 .2-2.2 2.5-1.5-1.2-3.4-2.9.2-1.5-1.5.3-2.9-3.4-1.2-1.5 2.5-2.2.2L10 2Z"
            transform="translate(1.5 1.4) scale(.87)"
          />
          <circle cx="12" cy="12" r="3" />
        </svg>
      </button>
      <button
        type="button"
        className="workspace-icon-button"
        aria-label="Chrome extension details"
        title="Chrome extension details"
        onClick={openChromeDetails}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M14.3 7.7a1 1 0 0 0 0 1.4l.6.6a1 1 0 0 0 1.4 0l4.3-4.3a6 6 0 0 1-7.9 7.9L5.5 20.5a2.1 2.1 0 0 1-3-3l7.2-7.2a6 6 0 0 1 7.9-7.9l-3.3 5.3Z" />
        </svg>
      </button>
    </>
  );
}
