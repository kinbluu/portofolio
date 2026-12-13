import {
  clientTools,
  createChatClientOptions,
  fetchServerSentEvents,
  sessionStoragePersistence,
  useChat,
  type InferChatMessages,
} from "@tanstack/ai-react";
import { TextPart } from "@tanstack/ai-react/ui";
import { ArrowUpRight, Mail, Send, Square } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useOverlayScrollbars } from "overlayscrollbars-react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ClipboardEvent,
  type ComponentPropsWithoutRef,
  type SubmitEvent,
} from "react";
import { useStickToBottom } from "use-stick-to-bottom";
import {
  chatLimits,
  chatRejectedCode,
  allowedChatLink,
  pageSectionLabels,
  type ChatContacts,
  showContactTool,
  showSectionTool,
  type PageSection,
} from "../lib/chat";
import ChatHeader from "./ChatHeader";
import "../styles/chat.css";

interface Props {
  assistant: string;
  initials: string;
  status: string;
  greeting: string;
  suggestions: string[];
  email: string;
  github: string;
  linkedin: string;
}

const fallbackError =
  "Sorry, the assistant can't respond right now. Please try again shortly.";

function describeError(error: Error) {
  return "code" in error && error.code === chatRejectedCode
    ? error.message
    : fallbackError;
}

const chatOptions = createChatClientOptions({
  threadId: "portfolio-assistant",
  connection: fetchServerSentEvents("/api/chat"),
  persistence: sessionStoragePersistence(),
  tools: clientTools(
    showSectionTool.client(({ section }) => ({
      shown: document.getElementById(section) !== null,
    })),
    showContactTool.client(() => ({ shown: true })),
  ),
});

type ChatMessage = InferChatMessages<typeof chatOptions>[number];

const bubble = "w-fit max-w-[85%] px-3.5 py-2.5 text-body/[1.5] wrap-anywhere";
const assistantBubble = `${bubble} rounded-[16px_16px_16px_4px] bg-paper ring-1 ring-line ring-inset`;
const userBubble = `${bubble} ml-auto rounded-[16px_16px_4px_16px] bg-accent text-paper`;
const chip =
  "hit-target min-h-11 w-fit rounded-pill bg-paper px-3.5 py-[7px] text-left text-caption/[1.5] font-medium text-accent ring-1 ring-accent ring-inset hover:bg-tint active:scale-[0.97] motion-safe:transition-[background-color,transform]";
const promptChip =
  "hit-target flex min-h-11 w-full items-center justify-center rounded-pill bg-paper px-4 py-[7px] text-center text-caption/[1.5] font-medium text-ink ring-1 ring-line ring-inset hover:bg-tint hover:text-accent hover:ring-accent active:scale-[0.98] motion-safe:transition-[background-color,color,box-shadow,transform]";
const roundButton =
  "grid size-11 shrink-0 place-items-center rounded-pill bg-accent text-paper hover:bg-accent-hover enabled:active:scale-[0.96] disabled:pointer-events-none disabled:opacity-50 motion-safe:transition-[background-color,transform]";

export function ChatMarkdown({
  content,
  contacts,
}: {
  content: string;
  contacts: ChatContacts;
}) {
  // Model output is untrusted: only Rahmat's own links stay clickable, images render as alt text (no remote fetch).
  const components = useMemo(
    () => ({
      a: ({ href = "", children }: ComponentPropsWithoutRef<"a">) => {
        const safe = allowedChatLink(href, contacts);
        if (!safe) return <span>{children}</span>;
        if (safe.startsWith("#")) return <a href={safe}>{children}</a>;
        if (safe.startsWith("mailto:")) return <a href={safe}>{children}</a>;
        return (
          <a href={safe} target="_blank" rel="noopener noreferrer">
            {children}
          </a>
        );
      },
      img: ({ alt }: ComponentPropsWithoutRef<"img">) => <span>{alt}</span>,
    }),
    [contacts],
  );
  return (
    <TextPart
      content={content}
      className="chat-markdown"
      components={components}
    />
  );
}

function SectionLink({ section }: { section: PageSection }) {
  return (
    <a
      href={`#${section}`}

      className={`${chip} inline-flex items-center gap-1.5`}
    >
      View {pageSectionLabels[section]}
      <ArrowUpRight size={14} />
    </a>
  );
}

function ContactCard({
  contacts: { email, github, linkedin },
}: {
  contacts: ChatContacts;
}) {
  return (
    <div className="flex w-full flex-col gap-2 rounded-[16px_16px_16px_4px] bg-paper p-3 ring-1 ring-line ring-inset">
      <a
        href={`mailto:${email}`}
        className="inline-flex h-11 min-w-0 items-center justify-center gap-2 rounded-pill bg-accent px-4 text-body font-medium text-paper hover:bg-accent-hover motion-safe:transition-colors"
      >
        <Mail size={16} className="shrink-0" />
        <span className="truncate">{email}</span>
      </a>
      <div className="grid grid-cols-2 gap-2">
        {[
          { label: "LinkedIn", href: linkedin },
          { label: "GitHub", href: github },
        ].map(({ label, href }) => (
          <a
            key={label}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-pill bg-paper px-4 text-body font-medium text-ink ring-1 ring-line ring-inset hover:ring-ink motion-safe:transition-colors"
          >
            {label}
            <ArrowUpRight size={16} />
          </a>
        ))}
      </div>
    </div>
  );
}

function MessageView({
  message,
  contacts,
}: {
  message: ChatMessage;
  contacts: ChatContacts;
}) {
  if (message.role === "user") {
    const text = message.parts
      .map((part) => (part.type === "text" ? part.content : ""))
      .join("");
    return <p className={userBubble}>{text}</p>;
  }

  const text = message.parts
    .filter((part) => part.type === "text")
    .map((part) => part.content.trim())
    .filter(Boolean)
    .join("\n\n");

  return (
    <>
      {text && (
        <div className={assistantBubble}>
          <ChatMarkdown content={text} contacts={contacts} />
        </div>
      )}
      {message.parts.map((part, index) => {
        if (part.type !== "tool-call" || part.input === undefined) return null;
        if (part.name === "show_section")
          return (
            <SectionLink
              key={`${part.id}-${index}`}
              section={part.input.section}
            />
          );
        if (part.name === "show_contact")
          return (
            <ContactCard key={`${part.id}-${index}`} contacts={contacts} />
          );
        return null;
      })}
    </>
  );
}

interface ChatState {
  messages: ChatMessage[];
  isLoading: boolean;
  error: Error | undefined;
  send: (text: string) => void;
  stop: () => void;
  retry: () => void;
  reset: () => void;
}

function ChatView({
  chat,
  assistant,
  initials,
  status,
  greeting,
  suggestions,
  email,
  github,
  linkedin,
}: Props & { chat?: ChatState }) {
  const [input, setInput] = useState("");
  const [clipped, setClipped] = useState(false);
  const reduced = useReducedMotion();
  const contacts = useMemo(
    () => ({ email, github, linkedin }),
    [email, github, linkedin],
  );
  const { scrollRef, contentRef, scrollToBottom, state } = useStickToBottom({
    initial: "instant",
    resize: "smooth",
  });
  const hostRef = useRef<HTMLDivElement>(null);
  const [initializeScrollbars] = useOverlayScrollbars({
    options: {
      scrollbars: {
        theme: "os-theme-rm3",
        autoHide: "move",
        autoHideSuspend: true,
      },
    },
    defer: true,
  });

  useEffect(() => {
    if (!hostRef.current || !scrollRef.current) return;
    initializeScrollbars({
      target: hostRef.current,
      elements: { viewport: scrollRef.current },
      cancel: { nativeScrollbarsOverlaid: true },
    });
  }, [initializeScrollbars, scrollRef]);

  useEffect(() => {
    const viewport = scrollRef.current;
    if (!viewport) return;
    const observer = new ResizeObserver(() => {
      if (state.isAtBottom) void scrollToBottom("instant");
    });
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [scrollRef, scrollToBottom, state]);

  const messages = chat?.messages ?? [];
  const isLoading = chat?.isLoading ?? false;
  const error = chat?.error;
  const limitReached =
    messages.filter((message) => message.role === "user").length >=
    chatLimits.turns;
  const last = messages.at(-1);
  const typing =
    isLoading &&
    !(
      last?.role === "assistant" &&
      last.parts.some((part) => part.type === "text" && part.content.trim())
    );

  const send = (text: string) => {
    const content = text.trim();
    if (!chat || !content || isLoading || limitReached) return;
    setInput("");
    setClipped(false);
    chat.send(content);
    void scrollToBottom();
  };

  const maxLength = chatLimits.messageLength;
  const nearMaxLength = input.length >= maxLength * 0.8;
  const atMaxLength = input.length >= maxLength;
  const lengthNotice = clipped
    ? `Text was shortened to ${maxLength} characters.`
    : atMaxLength
      ? `The ${maxLength}-character limit has been reached.`
      : "";

  const paste = (event: ClipboardEvent<HTMLInputElement>) => {
    const field = event.currentTarget;
    const selected = (field.selectionEnd ?? 0) - (field.selectionStart ?? 0);
    const pasted = event.clipboardData.getData("text").length;
    setClipped(field.value.length - selected + pasted > maxLength);
  };

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    send(input);
  };

  return (
    <>
      <ChatHeader
        assistant={assistant}
        initials={initials}
        status={status}
        onReset={messages.length > 0 ? chat?.reset : undefined}
      />
      <div ref={hostRef} data-lenis-prevent className="min-h-0 flex-1 bg-soft">
        <div
          ref={scrollRef}
          className="h-full overflow-y-auto overscroll-contain"
        >
          <div
            ref={contentRef}
            role="log"
            aria-live="polite"
            aria-busy={isLoading}
            className="flex min-h-full flex-col gap-3 p-4 lg:p-5"
          >
            {messages.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-3 py-1 text-center lg:gap-5 lg:py-6">
                <span
                  className="grid size-11 place-items-center rounded-pill bg-tint font-heading text-body font-bold text-accent lg:size-12 lg:text-body-l"
                  aria-hidden="true"
                >
                  {initials}
                </span>
                <p className="max-w-[30rem] text-label/[1.6] text-ink lg:text-body-l">
                  {greeting}
                </p>
                <div className="flex w-full max-w-[30rem] flex-col gap-2">
                  {suggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      disabled={!chat}
                      className={promptChip}
                      onClick={() => send(suggestion)}
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <AnimatePresence initial={false}>
                {messages.map((message) => (
                  <motion.div
                    key={message.id}
                    initial={reduced ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                    className="flex flex-col gap-3"
                  >
                    <MessageView message={message} contacts={contacts} />
                  </motion.div>
                ))}
              </AnimatePresence>
            )}
            {typing && (
              <div
                className={`${assistantBubble} flex items-center gap-1 py-3.5`}
              >
                {[0, 200, 400].map((delay) => (
                  <span
                    key={delay}
                    className="size-1.5 rounded-full bg-muted motion-safe:animate-pulse"
                    style={{ animationDelay: `${delay}ms` }}
                  ></span>
                ))}
                <span className="sr-only">Assistant is typing…</span>
              </div>
            )}
            {error && !isLoading && (
              <div
                role="alert"
                className={`${assistantBubble} flex flex-col items-start gap-1.5`}
              >
                <p>{describeError(error)}</p>
                <button
                  type="button"
                  className="hit-target text-caption/[1.5] font-medium text-accent"
                  onClick={chat?.retry}
                >
                  Try again
                </button>
              </div>
            )}
            {limitReached && !isLoading && (
              <div className="flex flex-col items-center gap-2 py-1 text-center">
                <p className="text-caption/[1.5] text-muted">
                  This conversation has reached its limit of {chatLimits.turns}{" "}
                  questions.
                </p>
                <button type="button" className={chip} onClick={chat?.reset}>
                  Start a new conversation
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
      <form
        onSubmit={submit}
        className="flex flex-col gap-1.5 border-t border-line p-3 lg:px-4 lg:py-3.5"
      >
        <p
          id="chat-message-limit"
          aria-live="polite"
          className={
            nearMaxLength
              ? `flex items-center justify-between gap-3 px-4 text-micro ${lengthNotice ? "font-medium text-accent" : "text-muted"}`
              : "sr-only"
          }
        >
          <span>{lengthNotice}</span>
          {nearMaxLength && (
            <span className="shrink-0 tabular-nums" aria-hidden="true">
              {input.length}/{maxLength}
            </span>
          )}
        </p>
        <div className="flex items-center gap-2 lg:gap-2.5">
          <label htmlFor="chat-message" className="sr-only">
            Question
          </label>
          <input
            id="chat-message"
            name="message"
            type="text"
            required
            autoComplete="off"
            maxLength={maxLength}
            aria-describedby="chat-message-limit"
            disabled={!chat || limitReached}
            placeholder="Ask about Rahmat…"
            value={input}
            onPaste={paste}
            onChange={(event) => {
              setInput(event.target.value);
              if (event.target.value.length < maxLength) setClipped(false);
            }}
            className="h-11 min-w-0 flex-1 rounded-pill bg-soft px-4 text-body-l sm:text-body/[1.5] text-ink ring-1 ring-transparent ring-inset placeholder:text-muted focus:ring-line disabled:opacity-60 motion-safe:transition-[box-shadow,background-color]"
          />
          {isLoading ? (
            <button
              type="button"
              aria-label="Stop response"
              className={roundButton}
              onClick={chat?.stop}
            >
              <Square size={14} fill="currentColor" />
            </button>
          ) : (
            <button
              type="submit"
              aria-label="Send question"
              disabled={!chat || limitReached}
              className={roundButton}
            >
              <Send size={18} />
            </button>
          )}
        </div>
      </form>
    </>
  );
}

function LiveChatPanel(props: Props) {
  const { messages, sendMessage, isLoading, error, stop, reload, clear } =
    useChat(chatOptions);
  const chat: ChatState = {
    messages,
    isLoading,
    error,
    stop,
    reset: clear,
    send: (text) => void sendMessage(text),
    retry: () => void reload(),
  };
  return <ChatView {...props} chat={chat} />;
}

const subscribeHydration = () => () => {};

export default function ChatPanel(props: Props) {
  const hydrated = useSyncExternalStore(
    subscribeHydration,
    () => true,
    () => false,
  );
  return hydrated ? <LiveChatPanel {...props} /> : <ChatView {...props} />;
}
