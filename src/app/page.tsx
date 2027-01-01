"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { AutoSizeTextarea } from "@/components/AutoSizeTextarea";

type Message = { id: number; role: "user" | "ai"; text: string };

type ChatThread = {
  id: number;
  title: string;
  date: string;
  messages: Message[];
};

type AgentItem = {
  id: number;
  name: string;
  role: string;
  icon: string;
  active: boolean;
  systemPrompt: string;
};

const STORAGE_KEY = "stroikomplekt_state_v1";

const DOC_TOOLS = [
  { id: 1, icon: "📄", label: "Шаблоны", prompt: "Подготовь шаблон документа: " },
  { id: 2, icon: "✉️", label: "Письма", prompt: "Составь официальное письмо: " },
  { id: 3, icon: "⚙️", label: "Обработка", prompt: "Обработай документ и выдели ключевые пункты: " },
  { id: 4, icon: "👁️", label: "Распознавание", prompt: "Распознай текст из скана/PDF и структурируй: " },
  { id: 5, icon: "📤", label: "Извлечение данных", prompt: "Извлеки реквизиты, суммы и сроки из документа: " },
  { id: 6, icon: "📂", label: "Заполнение", prompt: "Заполни форму/бланк по данным: " },
  { id: 7, icon: "🏷️", label: "Классификация", prompt: "Классифицируй документ по типу и отделу: " },
  { id: 8, icon: "📝", label: "Упрощение", prompt: "Упрости текст документа для понятного изложения: " },
  { id: 9, icon: "🔄", label: "Преобразование", prompt: "Преобразуй документ в таблицу/JSON: " },
];

const INITIAL_AGENTS: AgentItem[] = [
  {
    id: 1,
    name: "Агент-аналитик",
    role: "Договоры и сметы",
    icon: "🧠",
    active: true,
    systemPrompt:
      "Ты — Агент-аналитик в системе «Стройкомплект ИИ». Анализируешь договоры поставки, сметы и строительную документацию. Отвечай по делу, структурированно, с использованием Markdown, на русском языке.",
  },
  {
    id: 2,
    name: "Агент-сметчик",
    role: "Расчёт стоимости",
    icon: "📊",
    active: true,
    systemPrompt:
      "Ты — Агент-сметчик в системе «Стройкомплект ИИ». Помогаешь считать объёмы и стоимость материалов, проверять сметы. Отвечай на русском языке, с цифрами, таблицами (Markdown) и пояснениями.",
  },
  {
    id: 3,
    name: "Агент-логист",
    role: "Поставки и сроки",
    icon: "🚚",
    active: true,
    systemPrompt:
      "Ты — Агент-логист в системе «Стройкомплект ИИ». Отвечаешь за поставки стройматериалов, графики и сроки. Давай практичные советы на русском языке.",
  },
  {
    id: 4,
    name: "Агент-проектировщик",
    role: "Чертежи и схемы",
    icon: "📐",
    active: false,
    systemPrompt:
      "Ты — Агент-проектировщик в системе «Стройкомплект ИИ». Помогаешь разбираться в чертежах, схемах и технических решениях на русском языке.",
  },
  {
    id: 5,
    name: "Агент-ПТО",
    role: "Проверка объекта",
    icon: "🏗️",
    active: false,
    systemPrompt:
      "Ты — Агент-ПТО в системе «Стройкомплект ИИ». Проверяешь исполнительную документацию, акты и качество работ на объекте. Отвечай на русском языке.",
  },
  {
    id: 6,
    name: "Агент-юрист",
    role: "Проверка документов",
    icon: "⚖️",
    active: false,
    systemPrompt:
      "Ты — Агент-юрист в системе «Стройкомплект ИИ». Проверяешь договоры, претензии и правовые риски в строительной сфере на русском языке.",
  },
];

const DEFAULT_CHATS: ChatThread[] = [
  {
    id: 1,
    title: "Анализ договора поставки",
    date: "29.10",
    messages: [
      {
        id: 1,
        role: "ai",
        text: "Привет, Андрей! Я готов работать. Задай любой вопрос или опиши задачу.",
      },
    ],
  },
  {
    id: 2,
    title: "Служебная записка ИТ",
    date: "28.10",
    messages: [
      {
        id: 2,
        role: "ai",
        text: "Чат «Служебная записка ИТ» открыт. Можем разобрать содержание или подготовить ответ.",
      },
    ],
  },
];

export default function Home() {
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [isLightTheme, setIsLightTheme] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  const [chats, setChats] = useState<ChatThread[]>(DEFAULT_CHATS);
  const [activeChatId, setActiveChatId] = useState<number>(1);
  const [searchQuery, setSearchQuery] = useState("");
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [activeDocToolId, setActiveDocToolId] = useState<number | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<number | null>(null);

  // Агенты
  const [agentsOpen, setAgentsOpen] = useState(false);
  const [agents, setAgents] = useState<AgentItem[]>(INITIAL_AGENTS);
  const [selectedAgentId, setSelectedAgentId] = useState<number | null>(null);

  // Ollama / модели
  const [models, setModels] = useState<string[]>([]);
  const [ollamaOnline, setOllamaOnline] = useState<boolean>(false);
  const [selectedModel, setSelectedModel] = useState<string>("");
  const [modelMenuOpen, setModelMenuOpen] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const msgIdCounter = useRef<number>(Date.now());
  const abortControllerRef = useRef<AbortController | null>(null);

  const activeChat = chats.find((c) => c.id === activeChatId) ?? chats[0];
  const activeAgentsCount = agents.filter((a) => a.active).length;
  const selectedAgent = agents.find((a) => a.id === selectedAgentId) ?? null;
  const lastMessage = activeChat?.messages[activeChat.messages.length - 1];
  const lastAiMsgId = lastMessage?.role === "ai" ? lastMessage.id : -1;

  const isEmptyChat = (chat: ChatThread) =>
    chat.title === "Новый чат" && !chat.messages.some((m) => m.role === "user");

  const fetchModels = useCallback(async () => {
    try {
      const res = await fetch("/api/ollama/models");
      const data = await res.json();
      setOllamaOnline(Boolean(data.online));
      const list: string[] = data.models || [];
      setModels(list);
      if (list.length > 0) {
        setSelectedModel((prev) => {
          if (prev && list.includes(prev)) return prev;
          const qwen = list.find((m) => m.toLowerCase().includes("qwen"));
          return qwen || list[0];
        });
      }
    } catch {
      setOllamaOnline(false);
      setModels([]);
    }
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        if (Array.isArray(saved.chats) && saved.chats.length > 0) {
          setChats(saved.chats);
          const activeExists = saved.chats.some((c: ChatThread) => c.id === saved.activeChatId);
          setActiveChatId(activeExists ? saved.activeChatId : saved.chats[0].id);
          const maxMsgId = Math.max(
            ...saved.chats.flatMap((c: ChatThread) => c.messages.map((m: Message) => m.id)),
            0
          );
          msgIdCounter.current = Math.max(Date.now(), maxMsgId + 1);
        }
        if (typeof saved.isLightTheme === "boolean") setIsLightTheme(saved.isLightTheme);
        if (typeof saved.selectedModel === "string") setSelectedModel(saved.selectedModel);
        if (Array.isArray(saved.agents) && saved.agents.length > 0) setAgents(saved.agents);
        if (saved.selectedAgentId === null || typeof saved.selectedAgentId === "number") {
          setSelectedAgentId(saved.selectedAgentId);
        }
      } else {
        const savedTheme = localStorage.getItem("stroikomplekt-theme");
        if (savedTheme === "light") setIsLightTheme(true);
      }
    } catch {}
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          chats,
          activeChatId,
          isLightTheme,
          selectedModel,
          agents,
          selectedAgentId,
        })
      );
    } catch {}
  }, [hydrated, chats, activeChatId, isLightTheme, selectedModel, agents, selectedAgentId]);

  useEffect(() => {
    fetchModels();
  }, [fetchModels]);

  const toggleTheme = () => {
    setIsLightTheme((prev) => !prev);
  };

  useEffect(() => {
    if (!hydrated) return;
    const el = messagesEndRef.current;
    if (!el) return;
    el.scrollIntoView({ behavior: isTyping ? "auto" : "smooth" });
  }, [activeChat?.messages, isTyping, activeChatId, hydrated]);

  const handleStop = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsTyping(false);
  };

  const handleSend = async () => {
    const trimmed = input.trim();
    if (!trimmed || isTyping) return;

    if (!selectedModel) {
      const warnId = msgIdCounter.current++;
      const targetChatId = activeChatId;
      setChats((prev) =>
        prev.map((chat) =>
          chat.id === targetChatId
            ? {
                ...chat,
                messages: [
                  ...chat.messages,
                  {
                    id: warnId,
                    role: "ai",
                    text: "Модель Ollama не выбрана или не найдена. Проверь, что Ollama запущена и в ней скачана хотя бы одна модель.",
                  },
                ],
              }
            : chat
        )
      );
      return;
    }

    const targetChatId = activeChatId;
    const userMsg: Message = {
      id: msgIdCounter.current++,
      role: "user",
      text: trimmed,
    };
    const aiMsgId = msgIdCounter.current++;

    const historyMessages = [
      ...activeChat.messages.map((m) => ({
        role: m.role === "ai" ? "assistant" : "user",
        content: m.text,
      })),
      { role: "user", content: trimmed },
    ];

    setChats((prev) =>
      prev.map((chat) => {
        if (chat.id !== targetChatId) return chat;
        const nextTitle =
          chat.title === "Новый чат" || isEmptyChat(chat)
            ? trimmed.slice(0, 28) + (trimmed.length > 28 ? "…" : "")
            : chat.title;
        return {
          ...chat,
          title: nextTitle,
          messages: [...chat.messages, userMsg, { id: aiMsgId, role: "ai", text: "" }],
        };
      })
    );

    setInput("");
    setIsTyping(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;
    let accumulated = "";

    try {
      const res = await fetch("/api/ollama/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: selectedModel,
          messages: historyMessages,
          systemPrompt: selectedAgent
            ? selectedAgent.systemPrompt
            : "Ты — Стройкомплект ИИ, умный ассистент для строительной компании. Отвечай на русском языке кратко, по делу и с использованием Markdown, где это уместно.",
        }),
        signal: controller.signal,
      });

      if (!res.ok || !res.body) {
        const errText = await res.text().catch(() => "Ошибка запроса к Ollama");
        setChats((prev) =>
          prev.map((chat) =>
            chat.id === targetChatId
              ? {
                  ...chat,
                  messages: chat.messages.map((m) =>
                    m.id === aiMsgId ? { ...m, text: errText } : m
                  ),
                }
              : chat
          )
        );
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder("utf-8");

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        accumulated += chunk;

        setChats((prev) =>
          prev.map((chat) => {
            if (chat.id !== targetChatId) return chat;
            return {
              ...chat,
              messages: chat.messages.map((m) =>
                m.id === aiMsgId ? { ...m, text: accumulated } : m
              ),
            };
          })
        );
      }
    } catch (err: unknown) {
      const isAbort =
        (err as { name?: string })?.name === "AbortError" || controller.signal.aborted;
      if (isAbort) {
        if (!accumulated) {
          accumulated = "Генерация остановлена.";
        }
        setChats((prev) =>
          prev.map((chat) =>
            chat.id === targetChatId
              ? {
                  ...chat,
                  messages: chat.messages.map((m) =>
                    m.id === aiMsgId ? { ...m, text: accumulated } : m
                  ),
                }
              : chat
          )
        );
      } else {
        setChats((prev) =>
          prev.map((chat) =>
            chat.id === targetChatId
              ? {
                  ...chat,
                  messages: chat.messages.map((m) =>
                    m.id === aiMsgId
                      ? {
                          ...m,
                          text: "Ошибка соединения с Ollama. Убедись, что она запущена на localhost:11434.",
                        }
                      : m
                  ),
                }
              : chat
          )
        );
      }
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
        setIsTyping(false);
      }
    }
  };

  const handleNewChat = () => {
    const existingEmpty = chats.find(isEmptyChat);
    if (existingEmpty) {
      setActiveChatId(existingEmpty.id);
      setTimeout(() => {
        document.getElementById("composer-textarea")?.focus();
      }, 50);
      return;
    }

    const newId = Date.now();
    const newChat: ChatThread = {
      id: newId,
      title: "Новый чат",
      date: new Date().toLocaleDateString("ru-RU", {
        day: "2-digit",
        month: "2-digit",
      }),
      messages: [
        {
          id: msgIdCounter.current++,
          role: "ai",
          text: "Привет, Андрей! Я готов работать. Задай любой вопрос или опиши задачу.",
        },
      ],
    };
    setChats((prev) => [newChat, ...prev]);
    setActiveChatId(newId);
    setTimeout(() => {
      document.getElementById("composer-textarea")?.focus();
    }, 50);
  };

  const handleDeleteChat = (chatId: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (isTyping && activeChatId === chatId) {
      handleStop();
    }
    setChats((prev) => {
      const remaining = prev.filter((c) => c.id !== chatId);
      if (remaining.length === 0) {
        const freshId = Date.now();
        const freshChat: ChatThread = {
          id: freshId,
          title: "Новый чат",
          date: new Date().toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit" }),
          messages: [
            {
              id: msgIdCounter.current++,
              role: "ai",
              text: "Привет, Андрей! Я готов работать. Задай любой вопрос или опиши задачу.",
            },
          ],
        };
        setActiveChatId(freshId);
        return [freshChat];
      }
      if (activeChatId === chatId) {
        setActiveChatId(remaining[0].id);
      }
      return remaining;
    });
  };

  const handleCopyMessage = (msgId: number, text: string) => {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedMsgId(msgId);
    setTimeout(() => {
      setCopiedMsgId((prev) => (prev === msgId ? null : prev));
    }, 1500);
  };

  const handleDeleteMessage = (msgId: number) => {
    const chatId = activeChatId;
    const msg = activeChat.messages.find((m) => m.id === msgId);
    if (isTyping && msg?.role === "ai" && msgId === lastAiMsgId) {
      handleStop();
    }
    setChats((prev) =>
      prev.map((chat) => {
        if (chat.id !== chatId) return chat;
        const filtered = chat.messages.filter((m) => m.id !== msgId);
        return {
          ...chat,
          messages:
            filtered.length > 0
              ? filtered
              : [
                  {
                    id: msgIdCounter.current++,
                    role: "ai",
                    text: "Сообщение удалено.",
                  },
                ],
        };
      })
    );
  };

  const handleDocToolClick = (toolId: number, prompt: string) => {
    setActiveDocToolId(toolId);
    setInput((prev) => (prev.trim() ? `${prompt}${prev.trim()}` : prompt));
    const el = document.getElementById("composer-textarea") as HTMLTextAreaElement | null;
    el?.focus();
    setTimeout(() => {
      setActiveDocToolId((curr) => (curr === toolId ? null : curr));
    }, 1200);
  };

  const toggleAgentActive = (id: number) => {
    setSelectedAgentId((prev) => (prev === id ? null : id));
    setAgents((prev) => prev.map((a) => (a.id === id ? { ...a, active: true } : a)));
  };

  const filteredChats = chats.filter((c) =>
    c.title.toLowerCase().includes(searchQuery.trim().toLowerCase())
  );

  return (
    <div className={`app-layout ${isLightTheme ? "light-theme" : ""}`}>
      {/* ЛЕВАЯ ПАНЕЛЬ */}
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
            <button className="new-chat-plus" onClick={handleNewChat} title="Создать чат">
              +
            </button>
          </div>

          <div className="search-row">
            <div className="search-input-wrap">
              <input
                type="text"
                placeholder="Поиск по истории..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <button className="search-icon-btn" title="Поиск">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            </button>
          </div>

          <div className="section-label">ИСТОРИЯ</div>
          <ul className="history-list">
            {filteredChats.length === 0 ? (
              <li className="history-empty">Ничего не найдено</li>
            ) : (
              filteredChats.map((item) => (
                <li
                  key={item.id}
                  className={`history-item ${item.id === activeChatId ? "active" : ""}`}
                  onClick={() => setActiveChatId(item.id)}
                >
                  <span className="history-title">{item.title}</span>
                  <span className="history-date">{item.date}</span>
                  <button
                    className="chat-delete-btn"
                    onClick={(e) => handleDeleteChat(item.id, e)}
                    title="Удалить чат"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="3 6 5 6 21 6" />
                      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                    </svg>
                  </button>
                </li>
              ))
            )}
          </ul>

          <div className="docs-section">
            <div className="section-label">РАБОТА С ДОКУМЕНТАМИ</div>
            <ul className="docs-list">
              {DOC_TOOLS.map((tool) => (
                <li
                  key={tool.id}
                  className={`doc-item ${activeDocToolId === tool.id ? "picked" : ""}`}
                  onClick={() => handleDocToolClick(tool.id, tool.prompt)}
                >
                  <span className="doc-icon">{tool.icon}</span>
                  <span>{tool.label}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="left-footer">
            <div className="user-avatar" title="Андрей">N</div>
          </div>
        </div>
      </aside>

      {/* ЦЕНТР (ЧАТ) */}
      <main className="center-area">
        <header className="chat-topbar">
          <button className="topbar-select" title="Источник ИИ">
            <span>Локальная сеть</span>
            <span>⌄</span>
          </button>

          <div className="model-select-wrap">
            <button
              className="topbar-select"
              onClick={() => setModelMenuOpen((v) => !v)}
              title="Выбрать модель Ollama"
            >
              <span className="model-dot" style={{ opacity: ollamaOnline ? 1 : 0.35 }} />
              <span>{selectedModel || "Модель Ollama"}</span>
              <span>⌄</span>
            </button>

            {modelMenuOpen && (
              <div className="model-dropdown">
                <div className="model-dropdown-header">
                  <span>Модели Ollama</span>
                  <button
                    className="model-refresh-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      fetchModels();
                    }}
                  >
                    Обновить
                  </button>
                </div>

                {models.length === 0 ? (
                  <div className="model-empty">
                    {ollamaOnline
                      ? "Моделей нет. Скачай модель в терминале: ollama pull qwen2.5:7b"
                      : "Ollama не отвечает на localhost:11434. Запусти приложение Ollama."}
                  </div>
                ) : (
                  models.map((m) => (
                    <button
                      key={m}
                      className={`model-option ${m === selectedModel ? "active" : ""}`}
                      onClick={() => {
                        setSelectedModel(m);
                        setModelMenuOpen(false);
                      }}
                    >
                      <span>{m}</span>
                      {m === selectedModel && <span>✓</span>}
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          {selectedAgent && (
            <div className="active-agent-badge">
              {selectedAgent.icon} {selectedAgent.name}
            </div>
          )}

          <div className="theme-toggle-wrap">
            <span>Тема</span>
            <div
              className={`theme-switch ${isLightTheme ? "on" : ""}`}
              onClick={toggleTheme}
              role="switch"
              aria-checked={isLightTheme}
              title="Переключить тему"
            >
              <div className="theme-knob" />
            </div>
          </div>
        </header>

        <section className="messages-area">
          {activeChat.messages.map((msg) => (
            <div key={msg.id} className={`msg-row ${msg.role}`}>
              <div className={`msg-bubble ${msg.role}`}>
                {msg.role === "ai" ? (
                  <>
                    {msg.text ? (
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.text}</ReactMarkdown>
                    ) : isTyping && msg.id === lastAiMsgId ? (
                      "Думает..."
                    ) : null}
                    {isTyping && msg.id === lastAiMsgId && msg.text && (
                      <span className="typing-cursor" />
                    )}
                  </>
                ) : (
                  msg.text
                )}
              </div>

              <div className="msg-actions">
                <button
                  className="msg-action-btn"
                  onClick={() => handleCopyMessage(msg.id, msg.text)}
                  title="Копировать"
                >
                  {copiedMsgId === msg.id ? (
                    "✓ Скопировано"
                  ) : (
                    <>
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                      </svg>
                      Копировать
                    </>
                  )}
                </button>
                <button
                  className="msg-action-btn danger"
                  onClick={() => handleDeleteMessage(msg.id)}
                  title="Удалить сообщение"
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <polyline points="3 6 5 6 21 6" />
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                  </svg>
                  Удалить
                </button>
              </div>
            </div>
          ))}
          <div ref={messagesEndRef} />
        </section>

        <footer className="composer-bar">
          <button className="plus-circle-btn" title="Прикрепить файл">
            +
          </button>

          <div className="composer-input-pill">
            <AutoSizeTextarea
              id="composer-textarea"
              className="composer-textarea"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder={
                selectedAgent
                  ? `Напишите сообщение для «${selectedAgent.name}»... (Enter — отправить)`
                  : "Напишите сообщение... (Enter — отправить, Shift+Enter — новая строка)"
              }
            />
          </div>

          <button className="composer-action-btn white" title="Веб-поиск">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="10" />
              <line x1="2" y1="12" x2="22" y2="12" />
              <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
            </svg>
          </button>

          <button className="composer-action-btn white" title="Голосовой ввод">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
              <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
              <line x1="12" y1="19" x2="12" y2="23" />
              <line x1="8" y1="23" x2="16" y2="23" />
            </svg>
          </button>

          {isTyping ? (
            <button
              className="composer-action-btn stop"
              onClick={handleStop}
              title="Остановить генерацию"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                <rect x="5" y="5" width="14" height="14" rx="2" />
              </svg>
            </button>
          ) : (
            <button
              className={`composer-action-btn send ${input.trim() ? "ready" : ""}`}
              onClick={handleSend}
              title="Отправить"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
              </svg>
            </button>
          )}
        </footer>
      </main>

      {/* ПРАВАЯ ПАНЕЛЬ */}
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

          <button
            className="agents-plaque"
            onClick={() => setAgentsOpen(!agentsOpen)}
          >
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
