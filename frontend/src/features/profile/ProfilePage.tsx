
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import {
  UserRound,
  Phone,
  MessageCircle,
  Headphones,
  ChevronRight,
  ShieldCheck,
  LogOut,
  CheckCircle2,
  Zap,
  QrCode,
  Bot,
  Send,
  Sparkles,
  Clock3,
  ArrowLeft,
  UserRoundCheck,
  MessageSquareText,
  HelpCircle,
  Loader2,
  LifeBuoy,
} from 'lucide-react';

import {
  getSession,
  endSession,
  customerRequest,
} from '../../utils/session';

import { api } from '../../services/api';
import SectionTitle from '../../components/SectionTitle';

import './ProfilePage.scss';

// =====================================================
// TYPES
// =====================================================

interface SettingsResponse {
  success: boolean;
  settings: {
    restaurantName?: string;
    phone?: string;
  };
}

type ChatMode = 'assistant' | 'admin';

interface ChatMessage {
  id: string;
  sender: 'customer' | 'assistant' | 'admin';
  message: string;
  createdAt: string;
}

interface FAQ {
  id: number;
  question: string;
  keywords: string[];
  answer: string;
}

interface SupportConversationResponse {
  success?: boolean;
  message?: string;
  conversation?: {
    _id?: string;
    id?: string;
    messages?: ChatMessage[];
  };
  conversationId?: string;
  messages?: ChatMessage[];
}

// =====================================================
// FAQ KNOWLEDGE BASE
// =====================================================

const FAQS: FAQ[] = [
  {
    id: 1,
    question: 'How can I place an order?',
    keywords: ['place order', 'order food', 'ordering', 'buy food'],
    answer:
      'Ordering is simple! Browse our menu, select your favourite dishes, choose the portion and quantity, then add them to your cart. Continue to checkout to confirm your order. 😊',
  },
  {
    id: 2,
    question: 'How does table QR ordering work?',
    keywords: ['qr', 'scan', 'table qr', 'qr code'],
    answer:
      'Scan the QR code provided at your table. It connects your ordering session to your assigned table, so the restaurant team can identify where your order belongs.',
  },
  {
    id: 3,
    question: 'How can I track my order?',
    keywords: ['track', 'tracking', 'order status', 'where order'],
    answer:
      'Open the Orders or History section and select your order. You can see its latest status, payment information and preparation estimate whenever those details are available.',
  },
  {
    id: 4,
    question: 'How long does food preparation take?',
    keywords: ['prep time', 'preparation time', 'how long', 'waiting time', 'ready time'],
    answer:
      'Preparation time depends on the dishes you select. We calculate an estimated ready time using the preparation estimates for your ordered items. You can check the live countdown in order tracking.',
  },
  {
    id: 5,
    question: 'Which payment methods are available?',
    keywords: ['payment methods', 'upi', 'cash', 'pay online', 'payment option'],
    answer:
      'Available payment options are shown during checkout. Please select one of the methods displayed there. If you need help with a particular payment, I can connect you with restaurant staff.',
  },
  {
    id: 6,
    question: 'My UPI payment is not verified. What should I do?',
    keywords: ['upi payment', 'payment not verified', 'utr', 'transaction', 'pending payment'],
    answer:
      'Please keep your UPI transaction reference or UTR number ready. Payment verification may take some time. If your payment was deducted but your order still shows pending, contact our restaurant team.',
  },
  {
    id: 7,
    question: 'Can I pay by cash?',
    keywords: ['cash payment', 'pay cash', 'cash'],
    answer:
      'If cash payment is available for your order, you can select it during checkout. Follow the payment instructions displayed on the checkout screen.',
  },
  {
    id: 8,
    question: 'When will my order be confirmed?',
    keywords: ['order confirmed', 'confirmation', 'confirm order'],
    answer:
      'After you submit your order, it appears in your order tracking. The status will update as the restaurant processes and confirms it.',
  },
  {
    id: 9,
    question: 'Can I cancel my order?',
    keywords: ['cancel', 'cancellation', 'cancel order'],
    answer:
      'Cancellation depends on the current preparation stage and restaurant policy. Please contact restaurant staff as soon as possible so they can check your order.',
  },
  {
    id: 10,
    question: 'Can I change my order after placing it?',
    keywords: ['change order', 'edit order', 'modify', 'change item'],
    answer:
      'Changes may not be possible after the kitchen starts preparing your food. Please contact restaurant staff immediately with your order number and the change you need.',
  },
  {
    id: 11,
    question: 'An item is missing from my order.',
    keywords: ['missing item', 'item missing', 'not received', 'forgot item'],
    answer:
      'I am sorry about that. Please share your order number and the name of the missing item with our restaurant team. They can check and help resolve the issue.',
  },
  {
    id: 12,
    question: 'I received the wrong food item.',
    keywords: ['wrong item', 'incorrect food', 'wrong order', 'different item'],
    answer:
      'Sorry for the mix-up! Please tell our restaurant staff your order number, the item you ordered and the item you received. They will help you with the next steps.',
  },
  {
    id: 13,
    question: 'I have a food quality complaint.',
    keywords: ['quality', 'taste', 'food complaint', 'spoiled', 'cold food'],
    answer:
      'We are sorry your experience was not as expected. Please contact the restaurant team and explain which dish you had an issue with. Your feedback matters to us.',
  },
  {
    id: 14,
    question: 'Why is a menu item unavailable?',
    keywords: ['unavailable', 'out of stock', 'not available', 'menu item'],
    answer:
      'Some dishes may become temporarily unavailable depending on kitchen stock. The menu availability is updated by the restaurant team.',
  },
  {
    id: 15,
    question: 'What is the difference between half and full portions?',
    keywords: ['half portion', 'full portion', 'half', 'full size', 'portion'],
    answer:
      'Some menu items are available in half and full portions. Select the portion displayed on the menu before adding the item to your cart. The applicable price will update automatically.',
  },
  {
    id: 16,
    question: 'How do coupons and discounts work?',
    keywords: ['coupon', 'discount', 'offer', 'promo code'],
    answer:
      'If a coupon is available, enter its code in the checkout coupon section and apply it. The system will show whether it is valid and calculate the applicable discount.',
  },
  {
    id: 17,
    question: 'Where can I see my previous orders?',
    keywords: ['order history', 'previous orders', 'past order', 'old order'],
    answer:
      'Open the Orders or History section to see the orders associated with your current customer session. Select an order to view its details and tracking information.',
  },
  {
    id: 18,
    question: 'What if my payment was deducted but the order failed?',
    keywords: ['refund', 'money deducted', 'payment failed', 'refund status'],
    answer:
      'Please do not make another payment immediately. Keep your transaction reference and order details ready, then contact restaurant staff so they can investigate the payment.',
  },
  {
    id: 19,
    question: 'What are the restaurant opening hours?',
    keywords: ['opening hours', 'timings', 'open', 'close', 'restaurant time'],
    answer:
      'I do not have confirmed opening hours available right now. Please contact restaurant staff for the latest timings.',
  },
  {
    id: 20,
    question: 'How can I speak to a restaurant representative?',
    keywords: ['admin', 'human', 'staff', 'representative', 'contact', 'talk to someone', 'support person'],
    answer:
      'Of course! You can call the restaurant or choose “Continue chatting with admin” below. Your support conversation can then be sent to the restaurant team.',
  },
];

// =====================================================
// FAQ MATCHING
// =====================================================

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function findFAQ(message: string): FAQ | null {
  const query = normalizeText(message);

  if (!query) return null;

  let bestMatch: FAQ | null = null;
  let bestScore = 0;

  for (const faq of FAQS) {
    const question = normalizeText(faq.question);

    let score = 0;

    if (query === question) {
      score += 10;
    }

    for (const keyword of faq.keywords) {
      const normalizedKeyword = normalizeText(keyword);

      if (query.includes(normalizedKeyword)) {
        score += normalizedKeyword.includes(' ')
          ? 4
          : 2;
      }
    }

    const questionWords = question.split(' ').filter(
      (word) => word.length > 3
    );

    for (const word of questionWords) {
      if (query.includes(word)) {
        score += 1;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestMatch = faq;
    }
  }

  return bestScore >= 2 ? bestMatch : null;
}

// =====================================================
// CHAT HELPERS
// =====================================================

function makeMessage(
  sender: ChatMessage['sender'],
  message: string
): ChatMessage {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    sender,
    message,
    createdAt: new Date().toISOString(),
  };
}

function getConversationData(
  data: SupportConversationResponse
) {
  const conversation = data.conversation;

  return {
    id: String(
      conversation?._id ||
      conversation?.id ||
      data.conversationId ||
      ''
    ),
    messages: Array.isArray(data.messages)
      ? data.messages
      : Array.isArray(conversation?.messages)
        ? conversation.messages
        : [],
  };
}

// =====================================================
// COMPONENT
// =====================================================

export default function ProfilePage() {
  const s = getSession();
  const nav = useNavigate();

  const [name, setName] = useState(s?.name || '');
  const [restaurantName, setRestaurantName] = useState('SHRI HARI');
  const [supportPhone, setSupportPhone] = useState('');
  const [saved, setSaved] = useState(false);

  const [chatOpen, setChatOpen] = useState(false);
  const [chatMode, setChatMode] = useState<ChatMode>('assistant');
  const [messages, setMessages] = useState<ChatMessage[]>([
    makeMessage(
      'assistant',
      'Namaste! 🙏 Welcome to Shri Hari. I am your dining assistant. You can ask me about orders, payments, preparation time, menu items or anything related to your dining experience.'
    ),
  ]);

  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState('');
  const [conversationId, setConversationId] = useState('');

  const [showAllFAQs, setShowAllFAQs] = useState(false);

  const tableLabel =
    s?.table || localStorage.getItem('qrTable') || '2';

  const initials = (name.trim() || 'G')
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  const phoneDigits = supportPhone.replace(/\D/g, '');

  const whatsappNumber = phoneDigits.startsWith('91')
    ? phoneDigits
    : phoneDigits
      ? `91${phoneDigits}`
      : '';

  const suggestedFAQs = useMemo(
    () => FAQS.slice(0, 5),
    []
  );

  // ===================================================
  // LOAD RESTAURANT SETTINGS
  // ===================================================

  useEffect(() => {
    let active = true;

    const loadSettings = async () => {
      try {
        const response = await api<SettingsResponse>('/settings');

        if (!active) return;

        setRestaurantName(
          response.settings?.restaurantName?.trim() ||
            'SHRI HARI'
        );

        setSupportPhone(
          response.settings?.phone?.trim() || ''
        );
      } catch (error) {
        console.error(
          'Unable to load restaurant support details:',
          error
        );
      }
    };

    loadSettings();

    return () => {
      active = false;
    };
  }, []);

  // ===================================================
  // SAVE PROFILE
  // ===================================================

  const saveProfile = () => {
    if (!name.trim()) {
      alert('Please enter your name.');
      return;
    }

    if (s) {
      localStorage.setItem(
        'qrDineSession',
        JSON.stringify({
          ...s,
          name: name.trim(),
        })
      );
    }

    setName(name.trim());
    setSaved(true);

    window.setTimeout(() => setSaved(false), 2500);
  };

  // ===================================================
  // ADMIN CHAT POLLING
  // ===================================================

  const refreshAdminConversation = useCallback(async () => {
    if (!conversationId || chatMode !== 'admin') return;

    try {
      const response = await customerRequest(
        `/support/conversations/${encodeURIComponent(conversationId)}`
      );

      if (!response.ok) return;

      const data: SupportConversationResponse =
        await response.json();

      const conversationData = getConversationData(data);

      if (Array.isArray(conversationData.messages)) {
        setMessages(conversationData.messages);
      }
    } catch (error) {
      console.error('Unable to refresh support conversation:', error);
    }
  }, [conversationId, chatMode]);

  useEffect(() => {
    if (!chatOpen || chatMode !== 'admin' || !conversationId) {
      return;
    }

    refreshAdminConversation();

    const interval = window.setInterval(
      refreshAdminConversation,
      4000
    );

    return () => window.clearInterval(interval);
  }, [
    chatOpen,
    chatMode,
    conversationId,
    refreshAdminConversation,
  ]);

  // ===================================================
  // OPEN ASSISTANT
  // ===================================================

  const openAssistant = () => {
    setChatOpen(true);
    setChatError('');
  };

  // ===================================================
  // START ADMIN CONVERSATION
  // ===================================================

  const connectToAdmin = async () => {
    if (sending) return;

    setSending(true);
    setChatError('');

    try {
      const response = await customerRequest(
        '/support/conversations',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            customerName: name.trim() || s?.name || 'Guest',
            tableNumber: tableLabel,
            subject: 'Customer requested human support',
          }),
        }
      );

      const data: SupportConversationResponse =
        await response.json();

      if (!response.ok || data.success === false) {
        throw new Error(
          data.message || 'Unable to connect with restaurant staff.'
        );
      }

      const result = getConversationData(data);

      if (!result.id) {
        throw new Error(
          'The support server did not return a conversation ID.'
        );
      }

      setConversationId(result.id);
      setChatMode('admin');

      setMessages(
        result.messages.length
          ? result.messages
          : [
              makeMessage(
                'assistant',
                'Your conversation has been sent to the restaurant team. Please describe how we can help. A team member will reply here.'
              ),
            ]
      );
    } catch (error) {
      setChatError(
        error instanceof Error
          ? error.message
          : 'Unable to connect with restaurant staff.'
      );
    } finally {
      setSending(false);
    }
  };

  // ===================================================
  // SEND CHAT MESSAGE
  // ===================================================

  const sendMessage = async (text?: string) => {
    const messageText = (text ?? input).trim();

    if (!messageText || sending) return;

    setInput('');
    setChatError('');

    const customerMessage = makeMessage(
      'customer',
      messageText
    );

    setMessages((current) => [
      ...current,
      customerMessage,
    ]);

    // -----------------------------------------------
    // ADMIN CHAT
    // -----------------------------------------------

    if (chatMode === 'admin') {
      if (!conversationId) {
        setChatError('Your support conversation is not connected.');
        return;
      }

      setSending(true);

      try {
        const response = await customerRequest(
          `/support/conversations/${encodeURIComponent(conversationId)}/messages`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              message: messageText,
            }),
          }
        );

        const data = await response.json();

        if (!response.ok || data.success === false) {
          throw new Error(
            data.message || 'Unable to send your message.'
          );
        }

        if (Array.isArray(data.messages)) {
          setMessages(data.messages);
        }
      } catch (error) {
        setChatError(
          error instanceof Error
            ? error.message
            : 'Unable to send your message.'
        );
      } finally {
        setSending(false);
      }

      return;
    }

    // -----------------------------------------------
    // LOCAL FAQ ASSISTANT
    // -----------------------------------------------

    const matchedFAQ = findFAQ(messageText);

    window.setTimeout(() => {
      const answer = matchedFAQ
        ? matchedFAQ.answer
        : "I want to make sure you get the correct help. I couldn't find a reliable answer to that question in my current help topics. Would you like me to connect you with our restaurant team?";

      setMessages((current) => [
        ...current,
        makeMessage('assistant', answer),
      ]);
    }, 550);
  };

  // ===================================================
  // FAQ CLICK
  // ===================================================

  const askFAQ = (question: string) => {
    setChatOpen(true);
    sendMessage(question);
  };

  // ===================================================
  // END SESSION
  // ===================================================

  const handleLogout = () => {
    if (
      window.confirm('Are you sure you want to end this session?')
    ) {
      endSession();
      nav('/login');
    }
  };

  // ===================================================
  // RENDER
  // ===================================================

  return (
    <div className="page-wrap profile-page">
      <div className="profile-page-head">
        <span className="profile-eyebrow">
          {restaurantName.toUpperCase()} · TABLE {tableLabel}
        </span>

        <SectionTitle
          title="Your profile"
          description="Manage your ordering session and get instant assistance."
        />
      </div>

      {/* DINER BANNER */}
      <section className="profile-hero-banner">
        <div className="banner-ambient-orb" aria-hidden="true" />

        <div className="profile-hero-row">
          <div className="profile-avatar-badge">
            {initials || 'SH'}
          </div>

          <div className="profile-hero-info">
            <div className="active-diner-pill">
              <span className="live-dot" aria-hidden="true" />
              ACTIVE DINER · TABLE {tableLabel}
            </div>

            <h2>{name.trim() || 'Guest'}</h2>
            <p>{restaurantName} Guest Session</p>
          </div>
        </div>

        <div className="profile-hero-stats">
          <div className="stat-chip">
            <QrCode size={14} />
            <span>Table {tableLabel} Connected</span>
          </div>

          <div className="stat-chip">
            <Zap size={14} />
            <span>Live order preparation estimates</span>
          </div>
        </div>
      </section>

      {/* PROFILE DETAILS */}
      <section className="profile-card" style={{ animationDelay: '60ms' }}>
        <div className="profile-card-heading">
          <div className="profile-avatar">
            <UserRound size={19} />
          </div>

          <div>
            <span>YOUR ACCOUNT</span>
            <h3>Diner details</h3>
            <p>Update the name shown on your table orders.</p>
          </div>
        </div>

        <div className="profile-divider" />

        <label className="form-label">
          <span>Your name</span>

          <div className="profile-input-shell">
            <UserRound size={16} />

            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter your name"
              maxLength={80}
            />
          </div>
        </label>

        <div className="profile-detail-row">
          <div>
            <span>Assigned table</span>
            <small>Your table is locked for this QR session.</small>
          </div>

          <b>
            Table {tableLabel}
            <ShieldCheck size={15} />
          </b>
        </div>

        <button
          className={`primary-btn full-btn profile-save-button ${
            saved ? 'is-saved' : ''
          }`}
          type="button"
          onClick={saveProfile}
        >
          {saved ? (
            <>
              <CheckCircle2 size={17} />
              Changes saved
            </>
          ) : (
            'Save changes'
          )}
        </button>
      </section>

      {/* ================================================
          AI CUSTOMER ASSISTANT
      ================================================= */}
      <section
        className="profile-ai-card"
        style={{ animationDelay: '100ms' }}
      >
        <div className="profile-ai-heading">
          <div className="profile-ai-icon">
            <Bot size={23} />
            <span />
          </div>

          <div className="profile-ai-heading-copy">
            <span>SMART CUSTOMER SUPPORT</span>
            <h3>Shri Hari Assistant</h3>
            <p>
              Ask about orders, payments, menu and dining support.
            </p>
          </div>

          <span className="profile-ai-online">
            <i />
            Online
          </span>
        </div>

        <div className="profile-ai-welcome">
          <Sparkles size={18} />

          <div>
            <strong>Namaste! How can I help you?</strong>
            <p>
              Choose a question below or start a conversation with me.
            </p>
          </div>
        </div>

        <div className="profile-faq-heading">
          <div>
            <span>QUICK HELP</span>
            <h4>Frequently asked questions</h4>
          </div>

          <span>{FAQS.length} topics</span>
        </div>

        <div className="profile-faq-list">
          {(showAllFAQs ? FAQS : suggestedFAQs).map((faq) => (
            <button
              type="button"
              className="profile-faq-item"
              key={faq.id}
              onClick={() => askFAQ(faq.question)}
            >
              <span className="profile-faq-number">
                {String(faq.id).padStart(2, '0')}
              </span>

              <span>{faq.question}</span>

              <ChevronRight size={16} />
            </button>
          ))}
        </div>

        <button
          type="button"
          className="profile-faq-toggle"
          onClick={() => setShowAllFAQs((value) => !value)}
        >
          {showAllFAQs ? 'Show fewer questions' : 'View all 20 questions'}
          <ChevronRight
            size={15}
            className={showAllFAQs ? 'is-rotated' : ''}
          />
        </button>

        <button
          type="button"
          className="profile-ai-open-button"
          onClick={openAssistant}
        >
          <MessageSquareText size={17} />
          Chat with Shri Hari Assistant
          <ArrowLeft size={16} className="profile-ai-button-arrow" />
        </button>

        <div className="profile-ai-footer">
          <ShieldCheck size={14} />
          <span>
            Need personal assistance? You can connect with our restaurant team.
          </span>
        </div>
      </section>

      {/* CUSTOMER SUPPORT CONTACT OPTIONS */}
      <section
        className="profile-support-card"
        style={{ animationDelay: '140ms' }}
      >
        <div className="profile-support-heading">
          <div className="profile-support-icon">
            <Headphones size={20} />
          </div>

          <div>
            <span>CUSTOMER CARE</span>
            <h3>Talk to our team</h3>
            <p>
              Prefer speaking directly? Our restaurant contact options are here.
            </p>
          </div>
        </div>

        <div className="profile-support-options">
          {supportPhone && (
            <>
              <a
                href={`tel:${supportPhone.replace(/[^\d+]/g, '')}`}
                className="profile-support-option"
              >
                <span className="support-option-icon call">
                  <Phone size={18} />
                </span>

                <span className="support-option-info">
                  <b>Call restaurant</b>
                  <small>{supportPhone}</small>
                </span>

                <ChevronRight size={18} />
              </a>

              <a
                href={`https://wa.me/${whatsappNumber}`}
                target="_blank"
                rel="noopener noreferrer"
                className="profile-support-option"
              >
                <span className="support-option-icon whatsapp">
                  <MessageCircle size={18} />
                </span>

                <span className="support-option-info">
                  <b>WhatsApp support</b>
                  <small>Chat with our restaurant team</small>
                </span>

                <ChevronRight size={18} />
              </a>
            </>
          )}

          <button
            type="button"
            className="profile-support-option profile-support-chat-option"
            onClick={openAssistant}
          >
            <span className="support-option-icon email">
              <LifeBuoy size={18} />
            </span>

            <span className="support-option-info">
              <b>Chat with support</b>
              <small>Ask a question or connect to an admin</small>
            </span>

            <ChevronRight size={18} />
          </button>
        </div>

        {!supportPhone && (
          <p className="profile-support-note">
            Restaurant phone support details are not configured yet.
            Please ask restaurant staff for assistance.
          </p>
        )}

        <div className="profile-support-footer">
          <ShieldCheck size={15} />
          <span>
            We're here to make your dining experience better.
          </span>
        </div>
      </section>

      {/* END SESSION */}
      <section
        className="profile-session-card"
        style={{ animationDelay: '180ms' }}
      >
        <div>
          <b>End ordering session</b>
          <p>Finish your current session and return to login.</p>
        </div>

        <button
          type="button"
          className="profile-logout-button"
          onClick={handleLogout}
        >
          <LogOut size={16} />
          End session
        </button>
      </section>

      {/* ================================================
          CHAT WINDOW
      ================================================= */}
      {chatOpen && (
        <div
          className="profile-chat-overlay"
          onClick={() => setChatOpen(false)}
        >
          <section
            className="profile-chat-window"
            role="dialog"
            aria-modal="true"
            aria-label="Shri Hari customer support chat"
            onClick={(event) => event.stopPropagation()}
          >
            {/* CHAT HEADER */}
            <div className="profile-chat-header">
              <div className="profile-chat-header-icon">
                {chatMode === 'admin' ? (
                  <UserRoundCheck size={21} />
                ) : (
                  <Bot size={22} />
                )}
              </div>

              <div className="profile-chat-header-info">
                <strong>
                  {chatMode === 'admin'
                    ? 'Restaurant Support'
                    : 'Shri Hari Assistant'}
                </strong>

                <span>
                  <i />
                  {chatMode === 'admin'
                    ? 'Human support conversation'
                    : 'Instant FAQ assistance'}
                </span>
              </div>

              <button
                type="button"
                className="profile-chat-close"
                onClick={() => setChatOpen(false)}
                aria-label="Close chat"
              >
                <ArrowLeft size={19} />
              </button>
            </div>

            {/* CHAT MESSAGES */}
            <div className="profile-chat-messages">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`profile-chat-message ${
                    message.sender === 'customer'
                      ? 'is-customer'
                      : message.sender === 'admin'
                        ? 'is-admin'
                        : 'is-assistant'
                  }`}
                >
                  {message.sender !== 'customer' && (
                    <span className="profile-chat-sender">
                      {message.sender === 'admin'
                        ? 'Restaurant team'
                        : 'Shri Hari Assistant'}
                    </span>
                  )}

                  <div className="profile-chat-bubble">
                    {message.message}
                  </div>

                  <time>
                    {new Date(message.createdAt).toLocaleTimeString(
                      [],
                      {
                        hour: '2-digit',
                        minute: '2-digit',
                      }
                    )}
                  </time>
                </div>
              ))}

              {sending && (
                <div className="profile-chat-typing">
                  <Loader2 size={15} className="profile-chat-spinner" />
                  {chatMode === 'admin'
                    ? 'Sending message...'
                    : 'Preparing a response...'}
                </div>
              )}
            </div>

            {/* SUGGESTIONS */}
            {chatMode === 'assistant' && (
              <div className="profile-chat-suggestions">
                {suggestedFAQs.slice(0, 3).map((faq) => (
                  <button
                    type="button"
                    key={faq.id}
                    onClick={() => sendMessage(faq.question)}
                    disabled={sending}
                  >
                    {faq.question}
                  </button>
                ))}
              </div>
            )}

            {/* ADMIN ESCALATION */}
            {chatMode === 'assistant' && (
              <div className="profile-chat-escalation">
                <div>
                  <Headphones size={17} />

                  <span>
                    Need help from a real person?
                  </span>
                </div>

                <button
                  type="button"
                  onClick={connectToAdmin}
                  disabled={sending}
                >
                  {sending ? 'Connecting...' : 'Continue chatting with admin'}
                  <ChevronRight size={15} />
                </button>

                {supportPhone && (
                  <a
                    href={`tel:${supportPhone.replace(/[^\d+]/g, '')}`}
                  >
                    <Phone size={14} />
                    Call {supportPhone}
                  </a>
                )}
              </div>
            )}

            {chatError && (
              <div className="profile-chat-error">
                {chatError}
              </div>
            )}

            {/* INPUT */}
            <form
              className="profile-chat-input-area"
              onSubmit={(event) => {
                event.preventDefault();
                sendMessage();
              }}
            >
              <input
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder={
                  chatMode === 'admin'
                    ? 'Message restaurant team...'
                    : 'Ask me anything...'
                }
                maxLength={1000}
                aria-label="Type your message"
              />

              <button
                type="submit"
                disabled={!input.trim() || sending}
                aria-label="Send message"
              >
                <Send size={18} />
              </button>
            </form>

            <div className="profile-chat-bottom-note">
              {chatMode === 'admin'
                ? `Support request · ${name.trim() || 'Guest'} · Table ${tableLabel}`
                : 'Shri Hari digital customer assistant'}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
