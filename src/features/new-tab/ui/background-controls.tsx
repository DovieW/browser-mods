import { createRoot } from "react-dom/client";
import { Checkbox } from "../../../ui/checkbox";
import { Input } from "../../../ui/input";
import { Select } from "../../../ui/select";
import type { BackgroundSettings } from "../domain/background";

const presets = {
  "soft-wave": {
    mode: "wave",
    speed: "normal",
    repeat: true,
    restart: 0.35,
    width: 21,
    logoSpacing: "balanced",
  },
  "quick-blink": {
    mode: "blink",
    speed: "fast",
    repeat: true,
    restart: 2,
    width: 21,
    logoSpacing: "balanced",
  },
  "quiet-logos": {
    mode: "still",
    speed: "normal",
    repeat: false,
    restart: 0.35,
    width: 21,
    logoSpacing: "sparse",
  },
} as const satisfies Record<string, Partial<BackgroundSettings>>;

const presetOptions = [
  ["soft-wave", "Soft wave"],
  ["quick-blink", "Quick blink"],
  ["quiet-logos", "Quiet logos"],
] as const;
const spacingOptions = [
  ["dense", "Close"],
  ["balanced", "Balanced"],
  ["sparse", "Wide"],
] as const;

type Patch = Partial<Record<keyof BackgroundSettings, unknown>>;
type Option = readonly [value: string, label: string];

function Choice({
  id,
  label,
  options,
  value,
  change,
  portal,
}: {
  id: string;
  label: string;
  options: readonly Option[];
  value: string;
  change: (value: string) => void;
  portal: HTMLElement;
}) {
  return (
    <div className="background-field">
      <label htmlFor={id}>{label}</label>
      <Select
        id={id}
        options={options}
        value={value}
        onValueChange={change}
        portalContainer={portal}
      />
    </div>
  );
}

function NumberField({
  id,
  label,
  value,
  min,
  max,
  step,
  change,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  change: (value: string) => void;
}) {
  return (
    <div className="background-field">
      <label htmlFor={id}>{label}</label>
      <Input
        key={value}
        id={id}
        type="number"
        defaultValue={value}
        min={min}
        max={max}
        step={step}
        onBlur={(event) => {
          const field = event.currentTarget;
          if (
            field.validity.valid &&
            field.value &&
            Number(field.value) !== value
          )
            change(field.value);
          else field.value = String(value);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
        }}
      />
    </div>
  );
}

function BackgroundControls({
  settings,
  onChange,
  portal,
}: {
  settings: BackgroundSettings;
  onChange: (patch: Patch) => void;
  portal: HTMLElement;
}) {
  function choose(
    field: keyof BackgroundSettings,
    label: string,
    options: readonly Option[],
  ) {
    return (
      <Choice
        id={`background-${field}`}
        label={label}
        options={options}
        value={String(settings[field])}
        change={(value) => {
          onChange({ [field]: value });
        }}
        portal={portal}
      />
    );
  }
  const preset =
    Object.entries(presets).find(([, definition]) =>
      Object.entries(definition).every(
        ([field, value]) =>
          settings[field as keyof BackgroundSettings] === value,
      ),
    )?.[0] ?? "custom";

  return (
    <>
      {choose("type", "Style", [
        ["logos", "Logos"],
        ["dots", "Dotted"],
        ["plain", "Plain"],
      ])}
      {settings.type === "logos" && (
        <>
          <Choice
            id="background-preset"
            label="Preset"
            options={
              preset === "custom"
                ? [["custom", "Custom"], ...presetOptions]
                : presetOptions
            }
            value={preset}
            portal={portal}
            change={(value) => {
              const definition = Object.entries(presets).find(
                ([id]) => id === value,
              )?.[1];
              if (definition) onChange(definition);
            }}
          />
          {choose("logoSpacing", "Logo spacing", spacingOptions)}
          {choose("mode", "Animation", [
            ["wave", "Wave"],
            ["blink", "Blink"],
            ["still", "Still"],
          ])}
          {settings.mode !== "still" && (
            <>
              {choose("speed", "Speed", [
                ["slow", "Slow"],
                ["normal", "Normal"],
                ["fast", "Fast"],
              ])}
              {settings.mode === "wave" && (
                <NumberField
                  id="background-width"
                  label="Wave width (%)"
                  value={settings.width}
                  min={8}
                  max={50}
                  step={1}
                  change={(value) => {
                    onChange({ width: value });
                  }}
                />
              )}
              <div className="background-field">
                <label htmlFor="background-repeat">Repeat</label>
                <Checkbox
                  id="background-repeat"
                  checked={settings.repeat}
                  onCheckedChange={(value) => {
                    onChange({ repeat: value === true });
                  }}
                />
              </div>
              {settings.repeat && (
                <NumberField
                  id="background-restart"
                  label="Restart delay (s)"
                  value={settings.restart}
                  min={0}
                  max={20}
                  step={0.05}
                  change={(value) => {
                    onChange({ restart: value });
                  }}
                />
              )}
            </>
          )}
        </>
      )}
      {settings.type === "dots" && (
        <>
          {choose("dotSpacing", "Dot spacing", spacingOptions)}
          {choose("dotContrast", "Dot contrast", [
            ["soft", "Soft"],
            ["strong", "Strong"],
          ])}
        </>
      )}
      {settings.type === "plain" &&
        choose("tone", "Tone", [
          ["midnight", "Midnight"],
          ["graphite", "Graphite"],
          ["navy", "Navy"],
        ])}
    </>
  );
}

export function mountBackgroundControls(
  container: HTMLElement,
  portal: HTMLElement,
  onChange: (patch: Patch) => void,
) {
  const root = createRoot(container);
  return (settings: BackgroundSettings) => {
    root.render(
      <BackgroundControls
        settings={settings}
        onChange={onChange}
        portal={portal}
      />,
    );
  };
}
