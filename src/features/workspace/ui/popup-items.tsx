import { useRef, useState } from "react";
import { Content, Portal, Root, Trigger } from "@radix-ui/react-popover";
import { Command } from "cmdk";
import { Select } from "../../../ui/select";
import {
  isPopupTool,
  popupPresentation,
  popupTools,
  type PopupModes,
  type PopupTool,
} from "../domain/popup-tools";
import type { Preferences } from "../domain/preferences";
import { workflow, workflows, type Result } from "./model";
import { PopupMiniView } from "./popup-mini-view";
import { popupExamples } from "./popup-preview-data";
import { WorkspaceBrand } from "./workspace-brand";

const modes = [
  ["compact", "Start compact"],
  ["expanded", "Start expanded"],
] as const;

export function PopupItems({
  actions,
  prefs,
  save,
  fail,
}: {
  actions: Result[];
  prefs: Preferences;
  save: (items: string[], modes: PopupModes) => Promise<void>;
  fail: (error: unknown) => void;
}) {
  const items = prefs.popupItems;
  const presentation = prefs.popupModes;
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [candidate, setCandidate] = useState<PopupTool>();
  const [kind, setKind] = useState<"all" | "views" | "shortcuts">("all");
  const [candidateMode, setCandidateMode] = useState<"compact" | "expanded">(
    "compact",
  );
  const drag = useRef<string | undefined>(undefined);
  const available = [
    ...actions
      .filter(({ id }) => id !== "open-palette")
      .map((action) => ({ ...action, section: workflow(action) })),
    ...Object.entries(popupTools).map(([id, { label }]) => ({
      id,
      label,
      description: "",
      section: "Mini views",
    })),
  ].sort((a, b) => a.label.localeCompare(b.label));
  const groups =
    kind === "views"
      ? ["Mini views"]
      : kind === "shortcuts"
        ? [...workflows]
        : ["Mini views", ...workflows];
  const labelFor = (id: string) =>
    available.find((item) => item.id === id)?.label ?? id;
  async function update(next: string[], settings = presentation) {
    setPending(true);
    try {
      await save(next, settings);
    } catch (error) {
      fail(error);
    } finally {
      setPending(false);
    }
  }
  function move(id: string, position: number) {
    const from = items.indexOf(id);
    if (
      from < 0 ||
      position < 0 ||
      position >= items.length ||
      from === position ||
      pending
    )
      return;
    const next = items.filter((item) => item !== id);
    next.splice(position, 0, id);
    void update(next);
  }
  function close() {
    setOpen(false);
    setCandidate(undefined);
  }
  function choose(id: string) {
    if (isPopupTool(id)) {
      setCandidate(id);
      setCandidateMode("compact");
    } else {
      close();
      void update([...items, id]);
    }
  }

  return (
    <section id="popup-items" tabIndex={-1} aria-label="Customize popup">
      <div className="popup-editor">
        <div className="popup-editor-layout">
          <Root
            open={open}
            onOpenChange={(value) => {
              if (value) setOpen(value);
              else close();
            }}
          >
            <Trigger
              type="button"
              disabled={
                pending || available.every(({ id }) => items.includes(id))
              }
            >
              Add an item
            </Trigger>
            <Portal>
              <Content
                className="popup-item-picker"
                aria-label="Add a toolbar popup item"
                align="start"
                sideOffset={4}
                collisionPadding={8}
              >
                {candidate ? (
                  <div className="popup-candidate">
                    <h3>Preview {popupTools[candidate].label}</h3>
                    <p className="muted">Sample data</p>
                    <div
                      className="popup-mini-actions popup-preview-size"
                      role="group"
                      aria-label="Preview size"
                    >
                      {modes.map(([value, label]) => (
                        <button
                          key={value}
                          type="button"
                          aria-pressed={candidateMode === value}
                          onClick={() => {
                            setCandidateMode(value);
                          }}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <div inert>
                      <PopupMiniView
                        id={candidate}
                        data={popupExamples[candidate]}
                        mode={candidateMode}
                        style={prefs}
                        sample
                      />
                    </div>
                    <div className="popup-mini-actions">
                      <button
                        onClick={() => {
                          setCandidate(undefined);
                        }}
                      >
                        Back to items
                      </button>
                      <button
                        autoFocus
                        onClick={() => {
                          close();
                          void update([...items, candidate], {
                            ...presentation,
                            [candidate]: candidateMode,
                          });
                        }}
                      >
                        Add mini view
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div
                      className="popup-picker-types"
                      role="group"
                      aria-label="Item type"
                    >
                      {(
                        [
                          ["all", "All items"],
                          ["views", "Mini views"],
                          ["shortcuts", "Shortcut buttons"],
                        ] as const
                      ).map(([value, label]) => (
                        <button
                          key={value}
                          type="button"
                          aria-pressed={kind === value}
                          onClick={() => {
                            setKind(value);
                          }}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <Command
                      label="Search popup items"
                      filter={(value, search, keywords) => {
                        const text = [value, ...(keywords ?? [])]
                          .join(" ")
                          .toLowerCase();
                        return Number(
                          search
                            .toLowerCase()
                            .trim()
                            .split(/\s+/)
                            .every((term) => text.includes(term)),
                        );
                      }}
                    >
                      <Command.Input placeholder="Search popup items…" />
                      <Command.List label="Available popup items">
                        <Command.Empty>No matching items.</Command.Empty>
                        {groups.map((section) => (
                          <Command.Group heading={section} key={section}>
                            {available
                              .filter(
                                (item) =>
                                  item.section === section &&
                                  !items.includes(item.id),
                              )
                              .map(({ id, label, description }) => (
                                <Command.Item
                                  key={id}
                                  value={id}
                                  keywords={[label, section, description ?? ""]}
                                  onSelect={() => {
                                    choose(id);
                                  }}
                                >
                                  {label}
                                </Command.Item>
                              ))}
                          </Command.Group>
                        ))}
                      </Command.List>
                    </Command>
                  </>
                )}
              </Content>
            </Portal>
          </Root>
          {!items.length && <p className="muted">No popup items selected.</p>}
          <ol className="popup-item-list" aria-label="Popup item order">
            {items.map((id, index) => {
              const label = labelFor(id);
              const legacyLink =
                (id === "tab-discarder" || id === "rdp-tools") &&
                presentation[id] === undefined;
              return (
                <li
                  className="custom-row popup-editor-row"
                  key={id}
                  draggable={!pending}
                  onDragStart={(event) => {
                    drag.current = id;
                    event.dataTransfer.effectAllowed = "move";
                    event.dataTransfer.setData("text/plain", label);
                  }}
                  onDragEnd={() => {
                    drag.current = undefined;
                  }}
                  onDragOver={(event) => {
                    if (!drag.current || pending) return;
                    event.preventDefault();
                    event.dataTransfer.dropEffect = "move";
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    if (drag.current) move(drag.current, index);
                    drag.current = undefined;
                  }}
                >
                  <div className="popup-editor-item">
                    <strong>{label}</strong>
                    <small>
                      {isPopupTool(id) ? "Mini view" : "Shortcut button"}
                    </small>
                  </div>
                  {isPopupTool(id) && (
                    <Select
                      aria-label={`${label} presentation`}
                      value={
                        legacyLink
                          ? "link"
                          : popupPresentation(id, presentation)
                      }
                      options={
                        legacyLink
                          ? [["link", "Existing link"], ...modes]
                          : modes
                      }
                      disabled={pending}
                      onValueChange={(value) =>
                        void update(items, {
                          ...presentation,
                          [id]: value === "expanded" ? value : "compact",
                        })
                      }
                    />
                  )}
                  <div className="popup-editor-reorder">
                    <button
                      disabled={pending || index === 0}
                      aria-label={`Move ${label} up`}
                      onClick={() => {
                        move(id, index - 1);
                      }}
                    >
                      ↑
                    </button>
                    <button
                      disabled={pending || index === items.length - 1}
                      aria-label={`Move ${label} down`}
                      onClick={() => {
                        move(id, index + 1);
                      }}
                    >
                      ↓
                    </button>
                    <button
                      disabled={pending}
                      aria-label={`Remove ${label}`}
                      onClick={() => {
                        const next = Object.fromEntries(
                          Object.entries(presentation).filter(
                            ([tool]) => tool !== id,
                          ),
                        );
                        void update(
                          items.filter((item) => item !== id),
                          next,
                        );
                      }}
                    >
                      Remove
                    </button>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>

        <section className="popup-editor-preview" aria-label="Popup preview">
          <h3>Popup preview</h3>
          <p className="muted">
            Sample data. Site-specific tools appear on matching pages.
          </p>
          <div
            className="popup-editor-frame"
            tabIndex={0}
            aria-label="Scrollable popup sample"
          >
            <div inert>
              <header className="workspace-toolbar popup-toolbar">
                <WorkspaceBrand />
                <div className="popup-header-actions">
                  <button>Command palette</button>
                  <button>
                    {items.length ? "Options" : "Customize popup"}
                  </button>
                </div>
              </header>
              <div className="action-pane curated-popup">
                {items.map((id) =>
                  isPopupTool(id) ? (
                    <PopupMiniView
                      key={id}
                      id={id}
                      data={popupExamples[id]}
                      mode={popupPresentation(id, presentation)}
                      style={prefs}
                      legacy={presentation[id] === undefined}
                      sample
                    />
                  ) : (
                    <button key={id} className="shortcut-item result">
                      {labelFor(id)}
                    </button>
                  ),
                )}
              </div>
            </div>
          </div>
        </section>
      </div>
    </section>
  );
}
