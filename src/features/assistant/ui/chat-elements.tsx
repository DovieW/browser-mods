import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronRight,
  CircleAlert,
  Clipboard,
  LoaderCircle,
  ShieldCheck,
  Square,
  Wrench,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Review } from "../adapters/turn";

export type Message = { role: "user" | "assistant"; text: string };
export type Activity = {
  id: string;
  name: string;
  status: "running" | "done" | "error" | "review";
  detail?: string;
};

// Adapted from shadcn AI Elements Message, Message Scroller, Prompt Input,
// Tool, and Confirmation for the extension's Redact runtime and theme.
function formatted(value: string) {
  return value
    .split(/(```[\s\S]*?(?:```|$))/)
    .filter(Boolean)
    .map((chunk, index) =>
      chunk.startsWith("```") ? (
        <pre key={index}>
          <code>{chunk.replace(/^```[^\n]*\n?/, "").replace(/```$/, "")}</code>
        </pre>
      ) : (
        <div key={index} className="assistant-prose">
          {chunk
            .trim()
            .split(/(\*\*[^*\n]+\*\*|`[^`\n]+`)/g)
            .map((word, part) =>
              word.startsWith("**") && word.endsWith("**") ? (
                <strong key={part}>{word.slice(2, -2)}</strong>
              ) : word.startsWith("`") && word.endsWith("`") ? (
                <code key={part}>{word.slice(1, -1)}</code>
              ) : (
                word
              ),
            )}
        </div>
      ),
    );
}

export function ChatMessage({ message }: { message: Message }) {
  const [copied, setCopied] = useState(false);
  return (
    <article
      data-slot="ai-message"
      data-role={message.role}
      aria-label={message.role === "user" ? "You" : "Assistant"}
    >
      {message.role === "user" ? (
        <div className="assistant-prose">{message.text}</div>
      ) : (
        formatted(message.text)
      )}
      {message.role === "assistant" && (
        <button
          className="assistant-icon copy-message"
          type="button"
          title="Copy message"
          aria-label={copied ? "Copied" : "Copy message"}
          onClick={() => {
            void navigator.clipboard.writeText(message.text).then(
              () => {
                setCopied(true);
              },
              () => {
                setCopied(false);
              },
            );
          }}
        >
          {copied ? <Check size={15} /> : <Clipboard size={15} />}
        </button>
      )}
    </article>
  );
}

export function MessageScroller({
  children,
  revision,
}: {
  children: ReactNode;
  revision: unknown;
}) {
  const area = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const [away, setAway] = useState(false);
  useEffect(() => {
    const node = area.current;
    if (node && follow.current) node.scrollTop = node.scrollHeight;
  }, [revision]);
  return (
    <div className="assistant-scroll-region">
      <div
        data-slot="ai-message-scroller"
        ref={area}
        role="log"
        aria-label="Conversation"
        aria-live="off"
        onScroll={() => {
          const node = area.current;
          if (!node) return;
          follow.current =
            node.scrollHeight - node.clientHeight - node.scrollTop < 56;
          setAway(!follow.current);
        }}
      >
        {children}
      </div>
      {away && (
        <button
          type="button"
          className="assistant-jump"
          onClick={() => {
            follow.current = true;
            if (area.current)
              area.current.scrollTop = area.current.scrollHeight;
            setAway(false);
          }}
        >
          <ArrowDown size={14} /> Latest
        </button>
      )}
    </div>
  );
}

export function ToolActivity({
  items,
  hosts,
}: {
  items: Activity[];
  hosts: string[];
}) {
  if (!items.length) return null;
  return (
    <details data-slot="ai-tool">
      <summary>
        <ChevronRight size={14} className="assistant-chevron" />
        <Wrench size={14} />
        <span>
          {items.length} {items.length === 1 ? "tool call" : "tool calls"}
        </span>
        {hosts.length > 0 && (
          <small>
            {hosts.length === 1 ? hosts[0] : `${hosts.length} sites`}
          </small>
        )}
      </summary>
      <ul>
        {items.map((item) => (
          <li key={item.id}>
            {item.status === "done" ? (
              <Check size={14} />
            ) : item.status === "error" ? (
              <CircleAlert size={14} />
            ) : item.status === "review" ? (
              <ShieldCheck size={14} />
            ) : (
              <LoaderCircle size={14} className="assistant-spin" />
            )}
            <div>
              <strong>{item.name.replaceAll("_", " ")}</strong>
              {item.detail && <small>{item.detail}</small>}
            </div>
          </li>
        ))}
      </ul>
    </details>
  );
}

export function Confirmation({ review }: { review: Review }) {
  return (
    <section data-slot="ai-confirmation" aria-label="Review proposed actions">
      <header>
        <ShieldCheck size={17} />
        <strong>Review proposed actions</strong>
      </header>
      <ul>
        {review.changes.map((change, index) => (
          <li key={index}>{change}</li>
        ))}
      </ul>
      <footer>
        <button
          type="button"
          onClick={() => {
            review.decide(false);
          }}
        >
          Decline
        </button>
        <button
          type="button"
          className="assistant-primary"
          onClick={() => {
            review.decide(true);
          }}
        >
          Approve {review.changes.length === 1 ? "action" : "actions"}
        </button>
      </footer>
    </section>
  );
}

export function PromptInput({
  draft,
  onDraft,
  send,
  stop,
  running,
  disabled,
  children,
}: {
  draft: string;
  onDraft: (value: string) => void;
  send: () => void;
  stop: () => void;
  running: boolean;
  disabled: boolean;
  children: ReactNode;
}) {
  return (
    <form
      data-slot="ai-prompt-input"
      onSubmit={(event) => {
        event.preventDefault();
        if (!running && !disabled && draft.trim()) send();
      }}
    >
      <textarea
        rows={2}
        maxLength={8000}
        aria-label="Message AI Assistant"
        placeholder="Ask about a page or change a setting…"
        value={draft}
        disabled={disabled}
        onChange={(event) => {
          onDraft(event.currentTarget.value);
        }}
        onKeyDown={(event) => {
          if (
            event.key !== "Enter" ||
            event.shiftKey ||
            event.nativeEvent.isComposing
          )
            return;
          event.preventDefault();
          event.currentTarget.form?.requestSubmit();
        }}
      />
      <div data-slot="input-group-addon">
        {children}
        {running ? (
          <button
            type="button"
            className="assistant-icon"
            aria-label="Stop"
            title="Stop"
            onClick={stop}
          >
            <Square size={15} />
          </button>
        ) : (
          <button
            type="submit"
            className="assistant-icon assistant-primary"
            aria-label="Send"
            title="Send"
            disabled={disabled || !draft.trim()}
          >
            <ArrowUp size={17} />
          </button>
        )}
      </div>
    </form>
  );
}
