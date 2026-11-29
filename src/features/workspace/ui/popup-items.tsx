import { useState } from "react";
import { Content, Portal, Root, Trigger } from "@radix-ui/react-popover";
import { Command } from "cmdk";
import { popupTools } from "../domain/preferences";
import { workflow, workflows, type Result } from "./model";

export function PopupItems({
  actions,
  items,
  save,
}: {
  actions: Result[];
  items: string[];
  save: (items: string[]) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const available = [
    ...actions
      .filter(({ id }) => id !== "open-palette")
      .map((action) => ({ ...action, section: workflow(action) })),
    ...Object.entries(popupTools).map(([id, label]) => ({
      id,
      label,
      description: "",
      section: id === "tab-discarder" ? "Tabs & windows" : "Contextual tools",
    })),
  ].sort((a, b) => a.label.localeCompare(b.label));
  const sections = [...workflows, "Contextual tools"];
  async function update(next: string[]) {
    setPending(true);
    try {
      await save(next);
    } finally {
      setPending(false);
    }
  }
  function move(index: number, offset: number) {
    const id = items[index];
    if (!id) return;
    const next = items.filter((_, position) => position !== index);
    next.splice(index + offset, 0, id);
    void update(next);
  }
  return (
    <section id="popup-items" tabIndex={-1} aria-label="Customize popup">
      <Root open={open} onOpenChange={setOpen}>
        <Trigger
          type="button"
          disabled={pending || available.every(({ id }) => items.includes(id))}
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
            <Command
              label="Search popup items"
              filter={(value, search, keywords) => {
                const text = [value, ...(keywords ?? [])]
                  .join(" ")
                  .toLowerCase();
                const terms = search.toLowerCase().trim().split(/\s+/);
                return Number(terms.every((term) => text.includes(term)));
              }}
            >
              <Command.Input placeholder="Search popup items…" />
              <Command.List label="Available popup items">
                <Command.Empty>No matching items.</Command.Empty>
                {sections.map((section) => (
                  <Command.Group heading={section} key={section}>
                    {available
                      .filter(
                        (item) =>
                          item.section === section && !items.includes(item.id),
                      )
                      .map(({ id, label, description }) => (
                        <Command.Item
                          key={id}
                          value={id}
                          keywords={[label, section, description ?? ""]}
                          onSelect={() => {
                            setOpen(false);
                            void update([...items, id]);
                          }}
                        >
                          {label}
                        </Command.Item>
                      ))}
                  </Command.Group>
                ))}
              </Command.List>
            </Command>
          </Content>
        </Portal>
      </Root>
      {!items.length && <p className="muted">No popup items selected.</p>}
      <ol className="popup-item-list" aria-label="Popup item order">
        {items.map((id, index) => {
          const label = available.find((item) => item.id === id)?.label ?? id;
          return (
            <li className="custom-row" key={id}>
              <span>{label}</span>
              <button
                disabled={pending || index === 0}
                aria-label={`Move ${label} up`}
                onClick={() => {
                  move(index, -1);
                }}
              >
                ↑
              </button>
              <button
                disabled={pending || index === items.length - 1}
                aria-label={`Move ${label} down`}
                onClick={() => {
                  move(index, 1);
                }}
              >
                ↓
              </button>
              <button
                disabled={pending}
                aria-label={`Remove ${label}`}
                onClick={() => void update(items.filter((item) => item !== id))}
              >
                Remove
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
