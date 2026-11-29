import {
  Content,
  Icon,
  Item,
  ItemIndicator,
  ItemText,
  Portal,
  Root,
  ScrollDownButton,
  ScrollUpButton,
  Trigger,
  Value,
  Viewport,
} from "@radix-ui/react-select";
import type { ComponentProps } from "react";
import { CheckIcon } from "./check-icon";

function Chevron({ up = false }: { up?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={up ? "m6 15 6-6 6 6" : "m6 9 6 6 6-6"} />
    </svg>
  );
}

type SelectProps = Pick<
  ComponentProps<typeof Trigger>,
  "id" | "aria-label" | "aria-describedby"
> & {
  options: readonly (readonly [value: string, label: string])[];
  value: string;
  onValueChange: (value: string) => void;
  disabled?: boolean;
  placeholder?: string;
};

// Adapted from the shadcn/ui Radix Select registry for labeled settings fields.
export function Select({
  options,
  value,
  onValueChange,
  disabled = false,
  placeholder,
  ...trigger
}: SelectProps) {
  return (
    <Root value={value} onValueChange={onValueChange} disabled={disabled}>
      <Trigger data-slot="select-trigger" {...trigger}>
        <Value data-slot="select-value" placeholder={placeholder} />
        <Icon data-slot="select-chevron">
          <Chevron />
        </Icon>
      </Trigger>
      <Portal>
        <Content
          data-slot="select-content"
          position="popper"
          align="start"
          sideOffset={4}
          collisionPadding={8}
        >
          <ScrollUpButton data-slot="select-scroll-button">
            <Chevron up />
          </ScrollUpButton>
          <Viewport data-slot="select-viewport">
            {options.map(([id, label]) => (
              <Item data-slot="select-item" value={id} key={id}>
                <ItemText>{label}</ItemText>
                <ItemIndicator data-slot="select-item-indicator">
                  <CheckIcon />
                </ItemIndicator>
              </Item>
            ))}
          </Viewport>
          <ScrollDownButton data-slot="select-scroll-button">
            <Chevron />
          </ScrollDownButton>
        </Content>
      </Portal>
    </Root>
  );
}
