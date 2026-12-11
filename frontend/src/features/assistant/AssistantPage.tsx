import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Bot,
  Headphones,
  Loader2,
  Send,
  Sparkles,
  UserRoundCheck,
} from 'lucide-react';

import { customerRequest, getSession } from '../../utils/session';
import { api } from '../../services/api';

import './AssistantPage.scss';

interface SettingsResponse {
  success: boolean;
  settings: {
    restaurantName?: string;
    phone?: string;
  };
}

type AssistantMode = 'ai' | 'admin';

interface AssistantMessage {
  id: string;
  sender: 'customer' | 'assistant' | 'admin';
  message: string;
  createdAt: string;
}

interface SupportConversationResponse {
  success?: boolean;
  message?: string;
  conversation?: {
    _id?: string;
    id?: string;
    messages?: AssistantMessage[];
  };
  conversationId?: string;
  messages?: AssistantMessage[];
}

const STARTER_PROMPTS = [
  'What is today’s special?',
  'How long does order prep take?',
  'How do I pay at checkout?',
  'Connect me with restaurant staff',
];

function buildAssistantReply(prompt: string, tableLabel: string): string {
  const q = prompt.toLowerCase();

  if (q.includes('special') || q.includes('menu') || q.includes('dish')) {
    return `Check out SHRI HARI SPECIALS at the top of the menu for today’s fresh and hot picks. Tap any item to add it straight to your Table ${tableLabel} cart.`;
  }
  if (q.includes('prep') || q.includes('time') || q.includes('long') || q.includes('wait')) {
    return `Most dishes are prepared fresh in around 10–15 minutes once your order is confirmed for Table ${tableLabel}. You can track live progress in the Orders tab.`;
  }
  if (q.includes('pay') || q.includes('upi') || q.includes('cash') || q.includes('checkout')) {
    return `After adding items to your cart, open the Cart screen to review your items and complete payment using the checkout options shown for Table ${tableLabel}.`;
  }
  if (q.includes('staff') || q.includes('admin') || q.includes('human') || q.includes('help')) {
    return 'Tap the "Staff" button in the top bar anytime to connect directly with our restaurant team.';
  }

  return `I’m here to help with your Table ${tableLabel} dining session—ask me about today’s specials, preparation times, checkout & payments, or switch to live restaurant staff support anytime.`;
}

function createMessage(
  sender: AssistantMessage['sender'],
  message: string
): AssistantMessage {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    sender,
    message,
    createdAt: new Date().toISOString(),
  };
}

function parseConversation(data: SupportConversationResponse) {
  const conv = data.conversation;
  return {
    id: String(conv?._id || conv?.id || data.conversationId || ''),
    messages: Array.isArray(data.messages)
      ? data.messages
      : Array.isArray(conv?.messages)
        ? conv.messages
        : [],
  };
}

export default function AssistantPage() {
  const s = getSession();
  const nav = useNavigate();

  const tableLabel = s?.table || localStorage.getItem('qrTable') || '2';

  const [restaurantName, setRestaurantName] = useState('SHRI HARI');
  const [mode, setMode] = useState<AssistantMode>('ai');
  const [conversationId, setConversationId] = useState('');
  const [messages, setMessages] = useState<AssistantMessage[]>(() => [
    createMessage(
      'assistant',
      `Namaste! 🙏 Welcome to Shri Hari. I’m your AI Dining Assistant for Table ${tableLabel}. Ask me anything or pick a quick prompt below.`
    ),
  ]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;

    const loadSettings = async () => {
      try {
        const res = await api<SettingsResponse>('/settings');
        if (!active) return;
        setRestaurantName(res.settings?.restaurantName?.trim() || 'SHRI HARI');
      } catch {
        // Fallback to default restaurant name
      }
    };

    loadSettings();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const refreshAdminChat = useCallback(async () => {
    if (!conversationId || mode !== 'admin') return;

    try {
      const response = await customerRequest(
        `/support/conversations/${encodeURIComponent(conversationId)}`
      );
      if (!response.ok) return;

      const data: SupportConversationResponse = await response.json();
      const parsed = parseConversation(data);
      if (Array.isArray(parsed.messages)) {
        setMessages(parsed.messages);
      }
    } catch {
      // Ignore transient polling errors
    }
  }, [conversationId, mode]);

  useEffect(() => {
    if (mode !== 'admin' || !conversationId) return;

    refreshAdminChat();
    const timer = window.setInterval(refreshAdminChat, 4000);
    return () => window.clearInterval(timer);
  }, [mode, conversationId, refreshAdminChat]);

  const switchToAdminStaff = async () => {
    if (sending) return;

    setSending(true);
    setError('');

    try {
      const response = await customerRequest('/support/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: s?.name || 'Guest',
          tableNumber: tableLabel,
          subject: 'Customer requested live staff assistance',
        }),
      });

      const data: SupportConversationResponse = await response.json();

      if (!response.ok || data.success === false) {
        throw new Error(
          data.message || 'Unable to connect with restaurant staff.'
        );
      }

      const parsed = parseConversation(data);
      if (!parsed.id) {
        throw new Error('Missing support conversation ID.');
      }

      setConversationId(parsed.id);
      setMode('admin');
      setMessages(
        parsed.messages.length
          ? parsed.messages
          : [
              createMessage(
                'assistant',
                `Connected to ${restaurantName} staff for Table ${tableLabel}. Send your message below.`
              ),
            ]
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to connect with restaurant staff.'
      );
    } finally {
      setSending(false);
    }
  };

  const handleSend = async (presetText?: string) => {
    const text = (presetText ?? draft).trim();
    if (!text || sending) return;

    setDraft('');
    setError('');
    setMessages((prev) => [...prev, createMessage('customer', text)]);

    if (mode === 'admin') {
      if (!conversationId) {
        setError('Staff conversation is not connected.');
        return;
      }

      setSending(true);
      try {
        const response = await customerRequest(
          `/support/conversations/${encodeURIComponent(conversationId)}/messages`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: text }),
          }
        );

        const data = await response.json();
        if (!response.ok || data.success === false) {
          throw new Error(data.message || 'Unable to send message.');
        }

        if (Array.isArray(data.messages)) {
          setMessages(data.messages);
        }
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Unable to send message.'
        );
      } finally {
        setSending(false);
      }
      return;
    }

    setSending(true);
    window.setTimeout(() => {
      const reply = buildAssistantReply(text, tableLabel);
      setMessages((prev) => [...prev, createMessage('assistant', reply)]);
      setSending(false);
    }, 450);
  };

  return (
    <div className="page-wrap assistant-page">
      <header className="assistant-topbar">
       

        <div className="assistant-identity">
          <span className="assistant-avatar">
            {mode === 'admin' ? (
              <UserRoundCheck size={20} />
            ) : (
              <Bot size={20} />
            )}
          </span>

          <div className="assistant-title-wrap">
            <strong>
              {mode === 'admin'
                ? `${restaurantName} Staff`
                : `${restaurantName} AI Assistant`}
            </strong>
            <span>
              <i />
              Table {tableLabel} · {mode === 'admin' ? 'Live Staff' : 'AI Online'}
            </span>
          </div>
        </div>

        {mode === 'ai' && (
          <button
            type="button"
            className="assistant-staff-btn"
            onClick={switchToAdminStaff}
            disabled={sending}
          >
            <Headphones size={15} />
            <span>Staff</span>
          </button>
        )}
      </header>

      <div className="assistant-welcome-card">
        <Sparkles size={17} />
        <div>
          <strong>
            {mode === 'admin' ? 'Live Dining Support' : 'AI Dining Assistant'}
          </strong>
          <p>
            {mode === 'admin'
              ? 'Your messages go directly to the restaurant team.'
              : 'Ask about specials, prep time, or ordering at your table.'}
          </p>
        </div>
      </div>

      <div className="assistant-messages">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`assistant-msg-row ${
              msg.sender === 'customer'
                ? 'is-customer'
                : msg.sender === 'admin'
                  ? 'is-admin'
                  : 'is-ai'
            }`}
          >
            {msg.sender !== 'customer' && (
              <span className="assistant-msg-sender">
                {msg.sender === 'admin'
                  ? `${restaurantName} Staff`
                  : `${restaurantName} AI`}
              </span>
            )}

            <div className="assistant-msg-bubble">{msg.message}</div>

            <time>
              {new Date(msg.createdAt).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </time>
          </div>
        ))}

        {sending && (
          <div className="assistant-typing">
            <Loader2 size={15} className="assistant-spin" />
            <span>
              {mode === 'admin' ? 'Connecting / sending...' : 'AI is typing...'}
            </span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      <div className="assistant-composer-dock">
        {mode === 'ai' && (
          <div className="assistant-prompts">
            {STARTER_PROMPTS.map((prompt) => (
              <button
                type="button"
                key={prompt}
                className="assistant-prompt-chip"
                onClick={() => handleSend(prompt)}
                disabled={sending}
              >
                {prompt}
              </button>
            ))}
          </div>
        )}

        {error && <div className="assistant-error">{error}</div>}

        <form
          className="assistant-form"
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
        >
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={
              mode === 'admin'
                ? 'Write a message to restaurant staff...'
                : 'Ask the AI assistant...'
            }
            maxLength={1000}
            aria-label="Message input"
          />

          <button
            type="submit"
            disabled={!draft.trim() || sending}
            aria-label="Send message"
          >
            <Send size={18} />
          </button>
        </form>
      </div>
    </div>
  );
}