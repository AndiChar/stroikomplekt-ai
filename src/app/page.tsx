"use client";

import { useState, useRef, useEffect } from "react";
import { AutoSizeTextarea } from "@/components/AutoSizeTextarea";

type Msg = { id: number; role: "user" | "ai"; text: string };
type Chat = { id: number; title: string; date: string };
type Agent = { id: number; name: string; role: string; color: string };

export default function Home() {
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);

  const [chats, setChats] = useState<Chat[]>([
    { id: 1, title: "Анализ договора поставки", date: "29.10" },
    { id: 2, title: "Служебная записка ИТ", date: "28.10" },
  ]);
  const [activeChatId, setActiveChatId] = useState(1);

  const [messages, setMessages] = useState<Msg[]>([
    {
      id: 1,
      role: "ai",
      text: "Привет! Я Стройкомплект ИИ. Выбери агента справа или просто напиши задачу.",
    },
  ]);
  const [inputText, setInputText] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const [agents] = useState<Agent[]>([
    { id: 1, name: "Агент-аналитик", role: "Договоры и сметы", color: "#4F46E5" },
    { id: 2, name: "Агент-проектировщик", role: "Чертежи и схемы", color: "#0EA5E9" },
    { id: 3, name: "Агент-сметчик", role: "Расчёт стоимости", color: "#10B981" },
    { id: 4, name: "Агент-логист", role: "Поставки и сроки", color: "#F59E0B" },
  ]);
  const [selectedAgent, setSelectedAgent] = useState<Agent | null>(null);

  const chatAreaRef = useRef<HTMLDivElement>(null);
  const idCounter = useRef(2);

  const nextId = () => idCounter.current++;

  const handleSend = () => {
    if (!inputText.trim() || isLoading) return;
    const userMsg: Msg = { id: nextId(), role: "user", text: inputText.trim() };
    setMessages((prev) => [...prev, userMsg]);
    setInputText("");
    setIsLoading(true);

    // Заглушка ответа ИИ (потом заменим на реальный вызов)
    setTimeout(() => {
      const aiMsg: Msg = {
        id: nextId(),
        role: "ai",
        text: `Принял задачу: «${userMsg.text}». Агент «${
          selectedAgent?.name ?? "не выбран"
        }» подключается.`,
      };
      setMessages((prev) => [...prev, aiMsg]);
      setIsLoading(false);
    }, 800);
  };

  useEffect(() => {
    chatAreaRef.current?.scrollTo({
      top: chatAreaRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages]);

  return (
    <div className="layout">
      {/* ЛЕВАЯ ПАНЕЛЬ */}
      <aside className={`panel left ${leftCollapsed ? "collapsed" : ""}`}>
        <div className="panel-header">
          <h2>Чаты</h2>
          <button onClick={() => setLeftCollapsed(!leftCollapsed)}>
            {leftCollapsed ? "»" : "«"}
          </button>
        </div>
        {!leftCollapsed && (
          <>
            <input className="search" placeholder="Поиск по чатам..." />
            <ul className="chat-list">
              {chats.map((chat) => (
                <li
                  key={chat.id}
                  className={chat.id === activeChatId ? "active" : ""}
                  onClick={() => setActiveChatId(chat.id)}
                >
                  <span>{chat.title}</span>
                  <small>{chat.date}</small>
                </li>
              ))}
            </ul>
          </>
        )}
      </aside>

      {/* ЦЕНТР — ЧАТ */}
      <main className="chat-area">
        <div className="messages" ref={chatAreaRef}>
          {messages.map((msg) => (
            <div key={msg.id} className={`msg ${msg.role}`}>
              {msg.text}
            </div>
          ))}
          {isLoading && <div className="msg ai typing">Печатает…</div>}
        </div>

        <div className="composer">
          <AutoSizeTextarea
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder="Опиши задачу или вопрос…"
          />
          <button onClick={handleSend} disabled={isLoading || !inputText.trim()}>
            Отправить
          </button>
        </div>
      </main>

      {/* ПРАВАЯ ПАНЕЛЬ — АГЕНТЫ */}
      <aside className={`panel right ${rightCollapsed ? "collapsed" : ""}`}>
        <div className="panel-header">
          <button onClick={() => setRightCollapsed(!rightCollapsed)}>
            {rightCollapsed ? "«" : "»"}
          </button>
          <h2>Агенты</h2>
        </div>
        {!rightCollapsed && (
          <ul className="agent-list">
            {agents.map((agent) => (
              <li
                key={agent.id}
                className={`agent-card ${
                  selectedAgent?.id === agent.id ? "selected" : ""
                }`}
                onClick={() =>
                  setSelectedAgent(selectedAgent?.id === agent.id ? null : agent)
                }
              >
                <span
                  className="agent-dot"
                  style={{ backgroundColor: agent.color }}
                />
                <div>
                  <strong>{agent.name}</strong>
                  <small>{agent.role}</small>
                </div>
              </li>
            ))}
          </ul>
        )}
      </aside>
    </div>
  );
}