import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { Loader2, Send, Sparkles, User as UserIcon } from 'lucide-react';
import 'katex/dist/katex.min.css';
import { cn } from '../lib/utils';
import {
  buildStudentTutorContext,
  streamSparkReply,
  type SparkChatMessage,
} from '../lib/spark-ai';
import { User } from '../types';

const WELCOME: SparkChatMessage = {
  id: 'welcome',
  role: 'assistant',
  content:
    "I'm **Spark AI**, your Cambridge & ZIMSEC A-Level tutor. I use active recall — I'll ask questions and give hints before full solutions.\n\nWhat subject or topic are you working on today?",
};

function MarkdownContent({ content }: { content: string }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm, remarkMath]}
      rehypePlugins={[rehypeKatex]}
      components={{
        a: ({ href, children }) => (
          <a href={href} className="text-accent-cyan underline hover:text-accent-cyan/80" target="_blank" rel="noreferrer">
            {children}
          </a>
        ),
      }}
    >
      {content}
    </ReactMarkdown>
  );
}

function MarkdownBubble({ content }: { content: string }) {
  return (
    <div className="spark-markdown text-sm leading-relaxed text-text-main">
      <MarkdownContent content={content} />
    </div>
  );
}

export function SparkAIChat({ user }: { user?: User | null }) {
  const [messages, setMessages] = useState<SparkChatMessage[]>([WELCOME]);
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const studentContext = buildStudentTutorContext(user);

  const scrollToBottom = useCallback(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, isStreaming, scrollToBottom]);

  const handleSend = async () => {
    const text = input.trim();
    if (!text || isStreaming) return;

    setError(null);
    setInput('');

    const userMsg: SparkChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: text,
    };
    const assistantId = crypto.randomUUID();
    const prior = [...messages, userMsg];

    setMessages([...prior, { id: assistantId, role: 'assistant', content: '' }]);
    setIsStreaming(true);

    try {
      await streamSparkReply(prior, text, studentContext, (partial) => {
        setMessages((curr) =>
          curr.map((m) => (m.id === assistantId ? { ...m, content: partial } : m)),
        );
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Connection to Spark AI failed. Try again.';
      setError(message);
      setMessages((curr) =>
        curr.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                content: `**Connection error:** ${message}\n\nCheck that \`GEMINI_API_KEY\` is set in \`.env\` and that the **gemini-1.5-flash** model is enabled for your API key.`,
              }
            : m,
        ),
      );
    } finally {
      setIsStreaming(false);
      inputRef.current?.focus();
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col h-[min(72vh,680px)]"
    >
      <div className="mb-4">
        <div className="flex items-center gap-3 mb-2">
          <div className="p-2 rounded-xl bg-accent-cyan/10 text-accent-cyan">
            <Sparkles className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-2xl font-bold">Spark AI Tutor</h2>
            <p className="text-[10px] font-bold uppercase tracking-widest text-accent-cyan">
              gemini-1.5-flash · Active recall mode
            </p>
          </div>
        </div>
        <p className="text-text-slate text-sm">
          Cambridge & ZIMSEC A-Level support with probing questions, cloze hints, and step-by-step
          scaffolding — not just direct answers.
        </p>
      </div>

      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto rounded-2xl border border-accent-cyan/10 bg-bg-deep p-4 space-y-4 mb-4"
      >
        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          const isEmptyAssistant = msg.role === 'assistant' && !msg.content && isStreaming;

          return (
            <div
              key={msg.id}
              className={cn('flex gap-3', isUser ? 'flex-row-reverse' : 'flex-row')}
            >
              <div
                className={cn(
                  'shrink-0 w-8 h-8 rounded-lg flex items-center justify-center',
                  isUser ? 'bg-accent-yellow/10 text-accent-yellow' : 'bg-accent-cyan/10 text-accent-cyan',
                )}
              >
                {isUser ? <UserIcon className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
              </div>
              <div
                className={cn(
                  'max-w-[85%] rounded-2xl px-4 py-3 border',
                  isUser
                    ? 'bg-accent-yellow/10 border-accent-yellow/20 text-white'
                    : 'bg-bg-light border-accent-cyan/10',
                )}
              >
                {isUser ? (
                  <p className="text-sm text-white whitespace-pre-wrap">{msg.content}</p>
                ) : isEmptyAssistant ? (
                  <div className="flex items-center gap-2 text-accent-cyan text-sm">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span className="animate-pulse">Spark is thinking…</span>
                  </div>
                ) : (
                  <MarkdownBubble content={msg.content} />
                )}
              </div>
            </div>
          );
        })}
      </div>

      {error && (
        <p className="text-xs text-accent-red mb-2 px-1">{error}</p>
      )}

      <div className="flex gap-2 items-end">
        <textarea
          ref={inputRef}
          rows={2}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKeyDown}
          disabled={isStreaming}
          placeholder="Ask a syllabus question… (Enter to send, Shift+Enter for new line)"
          className="flex-1 resize-none bg-bg-light border border-accent-cyan/10 rounded-xl px-4 py-3 text-sm text-white placeholder:text-text-slate/60 focus:border-accent-cyan outline-none transition-colors disabled:opacity-50"
        />
        <button
          type="button"
          onClick={handleSend}
          disabled={isStreaming || !input.trim()}
          className={cn(
            'shrink-0 flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-bold uppercase tracking-widest text-[11px] transition-all',
            'bg-accent-cyan text-bg-deep hover:bg-accent-cyan/90 shadow-[0_0_20px_rgba(0,240,255,0.25)]',
            'disabled:opacity-40 disabled:cursor-not-allowed disabled:shadow-none',
          )}
        >
          {isStreaming ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <>
              <Send className="w-4 h-4" />
              Send
            </>
          )}
        </button>
      </div>
    </motion.div>
  );
}
