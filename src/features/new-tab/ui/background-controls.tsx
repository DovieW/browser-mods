import { createRoot } from "react-dom/client";
import { Checkbox } from "../../../ui/checkbox";
import { Input } from "../../../ui/input";
import { Select } from "../../../ui/select";
import {
  backgroundChoices,
  type BackgroundSettings,
} from "../domain/background";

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
  function choose(field: keyof typeof backgroundChoices, label: string) {
    return (
      <Choice
        id={`background-${field}`}
        label={label}
        options={backgroundChoices[field]}
        value={settings[field]}
        change={(value) => {
          onChange({ [field]: value });
        }}
        portal={portal}
      />
    );
  }
  function toggle(
    field:
      | "repeat"
      | "logoHoverColor"
      | "logoLinks"
      | "rotateLogos"
      | "expandedLogos",
    label: string,
  ) {
    const id = `background-${field}`;
    return (
      <div className="background-field">
        <label htmlFor={id}>{label}</label>
        <Checkbox
          id={id}
          checked={settings[field]}
          onCheckedChange={(value) => {
            onChange({ [field]: value === true });
          }}
        />
      </div>
    );
  }
  return (
    <>
      {choose("type", "Style")}
      {choose("color", "Background color")}
      {settings.type === "logos" && (
        <>
          {choose("logoSize", "Logo size")}
          {choose("logoSpacing", "Logo spacing")}
          {toggle("rotateLogos", "Rotate AI companies")}
          {settings.rotateLogos && choose("logoCadence", "Change lineup")}
          {toggle("expandedLogos", "Use bigger list of companies")}
          {toggle("logoHoverColor", "Color on hover")}
          {toggle("logoLinks", "Open logo links")}
          {choose("mode", "Animation")}
          {settings.mode !== "still" && (
            <>
              {choose("speed", "Speed")}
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
              {toggle("repeat", "Repeat")}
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
          {choose("dotSpacing", "Dot spacing")}
          {choose("dotContrast", "Dot contrast")}
        </>
      )}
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
