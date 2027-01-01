"use client";

import { useState, useRef, useEffect } from "react";
import { AutoSizeTextarea } from "@/components/AutoSizeTextarea";

type Message = { id: number; role: "user" | "ai"; text: string };
type ChatHistoryItem = { id: number; title: string; date: string };
type AgentItem = { id: number; name: string; role: string; icon: string; active: boolean };

const DOC_TOOLS = [
  { id: 1, icon: "📄", label: "Шаблоны" },
  { id: 2, icon: "✉️", label: "Письма" },
  { id: 3, icon: "⚙️", label: "Обработка" },
  { id: 4, icon: "👁️", label: "Распознавание" },
  { id: 5, icon: "📤", label: "Извлечение данных" },
  { id: 6, icon: "📂", label: "Заполнение" },
  { id: 7, icon: "🏷️", label: "Классификация" },
  { id: 8, icon: "📝", label: "Упрощение" },
  { id: 9, icon: "🔄", label: "Преобразование" },
];

const INITIAL_AGENTS: AgentItem[] = [
  { id: 1, name: "Агент-аналитик", role: "Договоры и сметы", icon: "🧠", active: true },
  { id: 2, name: "Агент-сметчик", role: "Расчёт стоимости", icon: "📊", active: true },
  { id: 3, name: "Агент-логист", role: "Поставки и сроки", icon: "🚚", active: true },
  { id: 4, name: "Агент-проектировщик", role: "Чертежи и схемы", icon: "📐", active: false },
  { id: 5, name: "Агент-ПТО", role: "Проверка объекта", icon: "🏗️", active: false },
  { id: 6, name: "Агент-юрист", role: "Проверка документов", icon: "⚖️", active: false },
];

export default function Home() {
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [isLightTheme, setIsLightTheme] = useState(false);
  const [history, setHistory] = useState<ChatHistoryItem[]>([
    { id: 1, title: "Анализ договора поставки", date: "29.10" },
    { id: 2, title: "Служебная записка ИТ", date: "28.10" },
  ]);
  const [activeChatId, setActiveChatId] = useState(1);
  const [messages, setMessages] = useState<Message[]>([
    { id: 1, role: "ai", text: "Привет, Андрей! Я готов работать. Задай любой вопрос или опиши задачу." },
  ]);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);

  const [agentsOpen, setAgentsOpen] = useState(false);
  const [agents, setAgents] = useState<AgentItem[]>(INITIAL_AGENTS);
  const [selectedAgentId, setSelectedAgentId] = useState<number | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const msgIdCounter = useRef(2);

  const activeAgentsCount = agents.filter((a) => a.active).length;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  const handleSend = () => {
    const trimmed = input.trim();
    if (!trimmed || isTyping) return;
    const userMsg: Message = { id: msgIdCounter.current++, role: "user", text: trimmed };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsTyping(true);

    setTimeout(() => {
      const currentAgent = agents.find((a) => a.id === selectedAgentId);
      const aiMsg: Message = {
        id: msgIdCounter.current++,
        role: "ai",
        text: currentAgent
          ? `${currentAgent.name} на связи. Принял задачу: «${trimmed}».`
          : `Принял задачу: «${trimmed}». Готов предложить решение.`,
      };
      setMessages((prev) => [...prev, aiMsg]);
      setIsTyping(false);
    }, 600);
  };

  const handleNewChat = () => {
    const newId = Date.now();
    setHistory((prev) => [
      { id: newId, title: "Новый чат", date: new Date().toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit" }) },
      ...prev,
    ]);
    setActiveChatId(newId);
    setMessages([
      { id: msgIdCounter.current++, role: "ai", text: "Привет, Андрей! Я готов работать. Задай любой вопрос или опиши задачу." },
    ]);
  };

  const toggleAgentActive = (id: number) => {
    setAgents((prev) => prev.map((a) => (a.id === id ? { ...a, active: !a.active } : a)));
    setSelectedAgentId((prev) => (prev === id ? null : id));
  };

  return (
    <div className={`app-layout ${isLightTheme ? "light-theme" : ""}`}>
      <aside className={`left-sidebar ${leftCollapsed ? "collapsed" : ""}`}>
        <button
          className="collapse-left-btn"
          onClick={() => setLeftCollapsed(!leftCollapsed)}
          title={leftCollapsed ? "Развернуть панель" : "Свернуть панель вправо"}
        >
          {leftCollapsed ? "›" : "‹"}
        </button>

        <div className="left-inner">
          <div className="new-chat-row">
            <span className="new-chat-title">Новый чат</span>
            <button className="new-chat-plus" onClick={handleNewChat}>+</button>
          </div>

          <div className="search-row">
            <div className="search-input-wrap">
              <input type="text" placeholder="Поиск по истории..." />
            </div>
            <button className="search-icon-btn">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            </button>
          </div>

          <div className="section-label">ИСТОРИЯ</div>
          <ul className="history-list">
            {history.map((item) => (
              <li
                key={item.id}
                className={`history-item ${item.id === activeChatId ? "active" : ""}`}
                onClick={() => setActiveChatId(item.id)}
              >
                <span className="history-title">{item.title}</span>
                <span className="history-date">{item.date}</span>
              </li>
            ))}
          </ul>

          <div className="left-spacer" />

          <div className="docs-section">
            <div className="section-label">РАБОТА С ДОКУМЕНТАМИ</div>
            <ul className="docs-list">
              {DOC_TOOLS.map((tool) => (
                <li key={tool.id} className="doc-item">
                  <span className="doc-icon">{tool.icon}</span>
                  <span>{tool.label}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="left-footer">
            <div className="user-avatar">N</div>
          </div>
        </div>
      </aside>

      <main className="center-area">
        <header className="chat-topbar">
          <button className="topbar-select">
            <span>Локальная сеть</span>
            <span>⌄</span>
          </button>
          <button className="topbar-select">
            <span>Qwen 3.7</span>
            <span>⌄</span>
          </button>
          <div className="theme-toggle-wrap">
            <span>Тема</span>
            <div className={`theme-switch ${isLightTheme ? "on" : ""}`} onClick={() => setIsLightTheme(!isLightTheme)}>
              <div className="theme-knob" />
            </div>
          </div>
        </header>

        <section className="messages-area">
          {messages.map((msg) => (
            <div key={msg.id} className={`msg-bubble ${msg.role}`}>{msg.text}</div>
          ))}
          {isTyping && <div className="msg-bubble ai">Печатает...</div>}
          <div ref={messagesEndRef} />
        </section>

        <footer className="composer-bar">
          <button className="plus-circle-btn">+</button>
          <div className="composer-input-pill">
            <AutoSizeTextarea
              className="composer-textarea"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder="Напишите сообщение... (Enter — отправить, Shift+Enter — новая строка)"
            />
          </div>

          <button className="composer-action-btn white">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="10" />
              <line x1="2" y1="12" x2="22" y2="12" />
              <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
            </svg>
          </button>

          <button className="composer-action-btn white">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
              <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
              <line x1="12" y1="19" x2="12" y2="23" />
              <line x1="8" y1="23" x2="16" y2="23" />
            </svg>
          </button>

          <button className={`composer-action-btn send ${input.trim() ? "ready" : ""}`} onClick={handleSend}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
              <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
            </svg>
          </button>
        </footer>
      </main>

      <aside className="right-sidebar">
        <div className="agents-widget">
          {agentsOpen && (
            <div className="agents-popup-up">
              <div className="agents-popup-header">
                <span>Все агенты отдела</span>
                <span>{activeAgentsCount} активны</span>
              </div>
              {agents.map((agent) => (
                <div
                  key={agent.id}
                  className={`agent-row-item ${selectedAgentId === agent.id ? "active" : ""}`}
                  onClick={() => toggleAgentActive(agent.id)}
                >
                  <div className="agent-row-left">
                    <div className="agent-avatar-mini">{agent.icon}</div>
                    <div>
                      <div className="agent-name">{agent.name}</div>
                      <div className="agent-role">{agent.role}</div>
                    </div>
                  </div>
                  <span className="agent-status-pill">
                    <span className="green-dot" />
                    {agent.active ? "Активен" : "Ожидает"}
                  </span>
                </div>
              ))}
            </div>
          )}

          <button className="agents-plaque" onClick={() => setAgentsOpen(!agentsOpen)}>
            <div className="agents-plaque-left">
              <div className="agents-robot-icon">🤖</div>
              <div>
                <div className="agents-plaque-title">Агенты отдела</div>
                <div className="agents-plaque-sub">
                  <span className="green-dot" />
                  <span>{activeAgentsCount} агентов • активны</span>
                </div>
              </div>
            </div>
            <span className={`agents-chevron ${agentsOpen ? "open" : ""}`}>⌄</span>
          </button>
        </div>
      </aside>
    </div>
  );
}