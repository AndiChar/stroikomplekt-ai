"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { AutoSizeTextarea } from "@/components/AutoSizeTextarea";
import { DocumentPackageModal } from "@/components/DocumentPackageModal";
import rehypeHighlight from "rehype-highlight";

type MessageAttachment = { name: string; size: number };
type Message = {
  id: number;
  role: "user" | "ai";
  text: string;
  thinking?: string;
  attachments?: MessageAttachment[];
  stoppedByLimit?: boolean;
  doneReason?: string;
  promptTokens?: number;
  evalTokens?: number;
};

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

type ParsedDoc = {
  id: number;
  name: string;
  size: number;
  text: string;
  file?: File;
  detectedFormat?: string;
  parseMode?: string;
  supported?: boolean;
  warning?: string | null;
  items?: Array<{ name: string; unit: string; qty: number; price: number; sum: number }>;
};

const STORAGE_KEY = "stroikomplekt_state_v2";

const DOC_TOOLS = [
  { id: 1, icon: "📄", label: "Шаблоны", prompt: "Подготовь шаблон документа по загруженному образцу: " },
  { id: 2, icon: "✉️", label: "Письма", prompt: "Составь официальное письмо на основе документа: " },
  { id: 3, icon: "⚙️", label: "Обработка", prompt: "Обработай документ и выдели ключевые пункты: " },
  { id: 4, icon: "👁️", label: "Распознавание", prompt: "Распознай и структурируй содержимое документа: " },
  { id: 5, icon: "📤", label: "Извлечение данных", prompt: "Извлеки реквизиты, суммы, сроки и обязательства из документа: " },
  { id: 6, icon: "📂", label: "Заполнение", prompt: "Заполни форму/бланк на основе данных из документа: " },
  { id: 7, icon: "🏷️", label: "Классификация", prompt: "Классифицируй документ по типу, отделу и уровню важности: " },
  { id: 8, icon: "📝", label: "Упрощение", prompt: "Упрости текст документа для понятного изложения: " },
  { id: 9, icon: "🔄", label: "Преобразование", prompt: "Преобразуй документ в структурированную таблицу или JSON: " },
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
      {
    id: 7,
    name: "Агент-История объекта",
    role: "Поиск по шифру и статусам",
    icon: "📁",
    active: true,
    systemPrompt:
      "Ты — Агент-История объекта в системе «Стройкомплект ИИ». Ты выдаешь отчеты по объектам.\n" +
      "ПРАВИЛА:\n" +
      "1. Отвечай строго по фактам из переданного блока [ДАННЫЕ ИЗ БАЗЫ...]. Ничего не выдумывай.\n" +
      "2. Если данные получены, ОБЯЗАТЕЛЬНО выводи в начале ответа Markdown-таблицу:\n" +
      "| Этап | Отдел | Статус | Примечание |\n" +
      "|---|---|---|---|\n" +
      "3. После таблицы напиши краткий текстовый вывод: что готово, что в работе, чего не хватает для сдачи объекта.\n" +
      "4. Если шифр не найден, напиши: «Объект не найден в базе. Проверьте шифр или добавьте данные».",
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
        text: "Привет, Андрей! Я готов работать. Задай любой вопрос, опиши задачу или перетащи документ прямо в чат.",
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

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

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
  const [enableThinking, setEnableThinking] = useState<boolean>(true);

  // Агенты
  const [agentsOpen, setAgentsOpen] = useState(false);
  const [agents, setAgents] = useState<AgentItem[]>(INITIAL_AGENTS);
  const [selectedAgentId, setSelectedAgentId] = useState<number | null>(null);

  // Ollama / модели
  const [models, setModels] = useState<string[]>([]);
  const [ollamaOnline, setOllamaOnline] = useState<boolean>(false);
  const [selectedModel, setSelectedModel] = useState<string>("");
  const [modelMenuOpen, setModelMenuOpen] = useState(false);

  // Документы
  const [attachedFiles, setAttachedFiles] = useState<ParsedDoc[]>([]);
  const [isProcessingFiles, setIsProcessingFiles] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Модалка пакета документов
  const [pkgModalOpen, setPkgModalOpen] = useState(false);
  const [pkgInitialFile, setPkgInitialFile] = useState<File | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const msgIdCounter = useRef<number>(0);
  const docIdCounter = useRef<number>(0);
  const abortControllerRef = useRef<AbortController | null>(null);

  const activeChat = chats.find((c) => c.id === activeChatId) ?? chats[0];
     // Инициализируем счетчики ID после загрузки в браузере (фикс ошибки Next.js 16 с Date.now())
   useEffect(() => {
     if (msgIdCounter.current === 0) {
       msgIdCounter.current = Date.now();
       docIdCounter.current = Date.now() + 1000;
     }
   }, []);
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
      const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem("stroikomplekt_state_v1");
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
        if (typeof saved.enableThinking === "boolean") setEnableThinking(saved.enableThinking);
        if (typeof saved.selectedModel === "string") setSelectedModel(saved.selectedModel);
        if (Array.isArray(saved.agents) && saved.agents.length > 0) {
          const savedIds = new Set(saved.agents.map((a: AgentItem) => a.id));
          const missing = INITIAL_AGENTS.filter((a) => !savedIds.has(a.id));
          setAgents(missing.length > 0 ? [...saved.agents, ...missing] : saved.agents);
        }
        if (saved.selectedAgentId === null || typeof saved.selectedAgentId === "number") {
          setSelectedAgentId(saved.selectedAgentId);
        }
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
          enableThinking,
          selectedModel,
          agents,
          selectedAgentId,
        })
      );
    } catch {}
  }, [hydrated, chats, activeChatId, isLightTheme, enableThinking, selectedModel, agents, selectedAgentId]);

  useEffect(() => {
    fetchModels();
  }, [fetchModels]);

  useEffect(() => {
    if (!hydrated) return;
    const el = messagesEndRef.current;
    if (!el) return;
    el.scrollIntoView({ behavior: isTyping ? "auto" : "smooth" });
  }, [activeChat?.messages, isTyping, activeChatId, hydrated]);

  const parseSingleFile = async (file: File, id: number, format = "auto"): Promise<ParsedDoc | null> => {
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("forceFormat", format);
      const res = await fetch("/api/documents/parse", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setFileError(data.error || `Не удалось прочитать ${file.name}`);
        return null;
      }
      return {
        id,
        name: data.name || file.name,
        size: data.size ?? file.size,
        text: data.text || "",
        file,
        detectedFormat: data.detectedFormat,
        parseMode: data.parseMode,
        supported: data.supported,
        warning: data.warning,
        items: data.items || [],
      };
    } catch {
      setFileError(`Ошибка загрузки файла ${file.name}`);
      return null;
    }
  };

  const handleFilesUpload = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setIsProcessingFiles(true);
    setFileError(null);

    for (const file of files) {
      const id = docIdCounter.current++;
      const doc = await parseSingleFile(file, id, "auto");
      if (doc) {
        setAttachedFiles((prev) => [...prev, doc]);
        if (!doc.supported) {
          setFileError(doc.warning || `Формат ${doc.detectedFormat || "unknown"} не поддерживается.`);
        }
      }
    }

    setIsProcessingFiles(false);
  };

  const handleReparseAttachment = async (docId: number, newFormat: string) => {
    const target = attachedFiles.find((f) => f.id === docId);
    if (!target?.file) return;
    setIsProcessingFiles(true);
    const updated = await parseSingleFile(target.file, docId, newFormat);
    setIsProcessingFiles(false);
    if (updated) {
      setAttachedFiles((prev) => prev.map((f) => (f.id === docId ? updated : f)));
      setFileError(updated.supported ? null : updated.warning || "Формат не поддерживается");
    }
  };

  const handleStop = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsTyping(false);
  };

  const handleContinue = async (msg: Message) => {
    if (!selectedModel || isTyping) return;
    const targetChatId = activeChatId;
    const prevText = msg.text || "";
    const prevThinking = msg.thinking || "";

    const historyMessages = [
      ...activeChat.messages
        .filter((m) => m.id !== msg.id && m.text && m.text.trim().length > 0)
        .map((m) => ({
          role: m.role === "ai" ? "assistant" : "user",
          content: m.text,
        })),
      { role: "assistant", content: prevText },
      {
        role: "user",
        content:
          "Продолжи ответ ровно с того места, где ты остановился. Не повторяй уже написанное, начни сразу с продолжения фразы.",
      },
    ];

    setIsTyping(true);
    const controller = new AbortController();
    abortControllerRef.current = controller;
    let accText = prevText;
    let accThinking = prevThinking;

    try {
      const res = await fetch("/api/ollama/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: selectedModel,
          messages: historyMessages,
          systemPrompt: selectedAgent
            ? selectedAgent.systemPrompt
            : "Ты — Стройкомплект ИИ. Продолжай ответ с места остановки без повторов.",
          think: enableThinking,
          numCtx: 40960,
        }),
        signal: controller.signal,
      });

      if (!res.ok || !res.body) {
        setFileError("Ошибка при продолжении генерации");
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let buf = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() || "";

        for (const line of lines) {
          if (!line.trim()) continue;
          try {
            const evt = JSON.parse(line);
            if (evt.type === "thinking") accThinking += evt.text;
            else if (evt.type === "content") accText += evt.text;
            else if (evt.type === "done") {
              const isLimit = evt.reason === "length";
              setChats((prev) =>
                prev.map((chat) => {
                  if (chat.id !== targetChatId) return chat;
                  return {
                    ...chat,
                    messages: chat.messages.map((m) =>
                      m.id === msg.id
                        ? {
                            ...m,
                            text: accText,
                            thinking: accThinking,
                            stoppedByLimit: isLimit,
                            promptTokens: evt.promptTokens,
                            evalTokens: evt.evalTokens,
                          }
                        : m
                    ),
                  };
                })
              );
            }
          } catch {}
        }

        setChats((prev) =>
          prev.map((chat) => {
            if (chat.id !== targetChatId) return chat;
            return {
              ...chat,
              messages: chat.messages.map((m) =>
                m.id === msg.id ? { ...m, text: accText, thinking: accThinking } : m
              ),
            };
          })
        );
      }
    } catch {
      // игнорируем отмену
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
        setIsTyping(false);
      }
      if (accText.trim().length > 0 && !doneReceived) {
        setChats((prev) =>
          prev.map((chat) => {
            if (chat.id !== targetChatId) return chat;
            return {
              ...chat,
              messages: chat.messages.map((m) =>
                m.id === aiMsgId
                  ? {
                      ...m,
                      stoppedByLimit: true,
                      doneReason: "stream_closed",
                      promptTokens,
                      evalTokens,
                    }
                  : m
              ),
            };
          })
        );
      } else if (doneReceived) {
        setChats((prev) =>
          prev.map((chat) => {
            if (chat.id !== targetChatId) return chat;
            return {
              ...chat,
              messages: chat.messages.map((m) =>
                m.id === aiMsgId
                  ? {
                      ...m,
                      stoppedByLimit: doneReason === "length",
                      doneReason,
                      promptTokens,
                      evalTokens,
                    }
                  : m
              ),
            };
          })
        );
      }
    }
  };

  const handleSend = async () => {
    const trimmed = input.trim();
    if (!trimmed && attachedFiles.length === 0) return;
    if (isTyping) return;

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
                    text: "Модель Ollama не выбрана или не найдена. Проверь, что Ollama запущена.",
                  },
                ],
              }
            : chat
        )
      );
      return;
    }

    const targetChatId = activeChatId;
    const displayText = trimmed || "Проанализируй прикреплённый документ.";

    let docContext = "";
    if (attachedFiles.length > 0) {
      const MAX_CHARS = 140000;
      let remaining = MAX_CHARS;
      const parts: string[] = [];
      for (const f of attachedFiles) {
        if (remaining <= 0) break;
        const chunk = f.text.slice(0, remaining);
        parts.push(
          `--- Документ: ${f.name} (${formatBytes(f.size)}) ---\n${chunk}${
            f.text.length > chunk.length ? "\n...[текст обрезан]" : ""
          }`
        );
        remaining -= chunk.length;
      }
      docContext = parts.join("\n\n");
    }

       // RAG для агента "История объекта" (id = 7)
   let ragContext = "";
   if (selectedAgentId === 7) {
     const codeMatch = displayText.match(/\d+\.\d+\.\d+/);
     if (codeMatch) {
       try {
         const res = await fetch(`/api/object-history?code=${codeMatch[0]}`);
         const data = await res.json();
         if (res.ok && data.object) {
           ragContext = `
   [ДАННЫЕ ИЗ БАЗЫ ПО ОБЪЕКТУ ${codeMatch[0]}]
   Название: ${data.object.name}
   Заказчик: ${data.object.customer}
   События:
   ${data.object.events.map((e: any) => `  - ${e.date} | ${e.type} | ${e.department} | статус: ${e.status} | ${e.description}`).join("\n")}
   [/ДАННЫЕ]`;
         } else {
           ragContext = `\n[ОБЪЕКТ ${codeMatch[0]} НЕ НАЙДЕН В БАЗЕ]\n`;
         }
       } catch {
         ragContext = `\n[ОШИБКА ПОЛУЧЕНИЯ ДАННЫХ ПО ОБЪЕКТУ ${codeMatch[0]}]\n`;
       }
     } else {
       ragContext = `\n[ШИФР ОБЪЕКТА НЕ УКАЗАН. ПРИМЕР: 1234.3.2]\n`;
     }
   }

   const fullUserPromptForAI = [
     docContext ? `Прикреплённые документы:\n${docContext}` : "",
     ragContext,
     `Запрос пользователя:\n${displayText}`,
   ]
     .filter(Boolean)
     .join("\n");

    const userAttachments: MessageAttachment[] | undefined =
      attachedFiles.length > 0
        ? attachedFiles.map((f) => ({ name: f.name, size: f.size }))
        : undefined;

    const userMsg: Message = {
      id: msgIdCounter.current++,
      role: "user",
      text: displayText,
      attachments: userAttachments,
    };
    const aiMsgId = msgIdCounter.current++;

    const historyMessages = [
      ...activeChat.messages
        .filter((m) => m.text && m.text.trim().length > 0)
        .map((m) => ({
          role: m.role === "ai" ? "assistant" : "user",
          content: m.text,
        })),
      { role: "user", content: fullUserPromptForAI },
    ];

    setChats((prev) =>
      prev.map((chat) => {
        if (chat.id !== targetChatId) return chat;
        const nextTitle =
          chat.title === "Новый чат" || isEmptyChat(chat)
            ? displayText.slice(0, 28) + (displayText.length > 28 ? "…" : "")
            : chat.title;
        return {
          ...chat,
          title: nextTitle,
          messages: [
            ...chat.messages,
            userMsg,
            { id: aiMsgId, role: "ai", text: "", thinking: "" },
          ],
        };
      })
    );

    setInput("");
    setAttachedFiles([]);
    setFileError(null);
    setIsTyping(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;
    let accText = "";
    let accThinking = "";
    let doneReceived = false;
    let doneReason = "";
    let promptTokens = 0;
    let evalTokens = 0;

    try {
      const res = await fetch("/api/ollama/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: selectedModel,
          messages: historyMessages,
          systemPrompt: selectedAgent
            ? selectedAgent.systemPrompt
            : "Ты — Стройкомплект ИИ, умный ассистент для строительной компании. Отвечай на русском языке по делу и с использованием Markdown. Если пользователь прикрепил документ или код и просит проанализировать — дай подробный структурированный разбор: архитектура, найденные ошибки, узкие места, рекомендации по улучшению. Не ограничивайся кратким пересказом. КРИТИЧЕСКОЕ ПРАВИЛО: если в документе/OCR есть пометки [неразборчиво], пустые поля или «не распознан» — НЕ ПРИДУМЫВАЙ данные.",
          think: enableThinking,
          numCtx: 40960,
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
      let buf = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() || "";

        for (const line of lines) {
          if (!line.trim()) continue;
          try {
            const evt = JSON.parse(line);
            if (evt.type === "thinking") {
              accThinking += evt.text;
            } else if (evt.type === "content") {
              accText += evt.text;
            } else if (evt.type === "error") {
              accText += `\nОшибка: ${evt.message}`;
            } else if (evt.type === "done") {
              const isLimit = evt.reason === "length";
              setChats((prev) =>
                prev.map((chat) => {
                  if (chat.id !== targetChatId) return chat;
                  return {
                    ...chat,
                    messages: chat.messages.map((m) =>
                      m.id === aiMsgId
                        ? {
                            ...m,
                            stoppedByLimit: isLimit,
                            promptTokens: evt.promptTokens,
                            evalTokens: evt.evalTokens,
                          }
                        : m
                    ),
                  };
                })
              );
            }
          } catch {}
        }

        setChats((prev) =>
          prev.map((chat) => {
            if (chat.id !== targetChatId) return chat;
            return {
              ...chat,
              messages: chat.messages.map((m) =>
                m.id === aiMsgId
                  ? { ...m, text: accText, thinking: accThinking }
                  : m
              ),
            };
          })
        );
      }
    } catch (err: unknown) {
      const isAbort =
        (err as { name?: string })?.name === "AbortError" || controller.signal.aborted;
      if (isAbort) {
        if (!accText && !accThinking) {
          accText = "Генерация остановлена.";
        }
        setChats((prev) =>
          prev.map((chat) =>
            chat.id === targetChatId
              ? {
                  ...chat,
                  messages: chat.messages.map((m) =>
                    m.id === aiMsgId
                      ? {
                          ...m,
                          text: accText,
                          thinking: accThinking,
                          stoppedByLimit: true,
                          doneReason: m.doneReason || "aborted",
                        }
                      : m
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
          text: "Привет, Андрей! Я готов работать. Задай любой вопрос, опиши задачу или перетащи документ прямо в чат.",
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

  const handleDownloadMessage = (msg: Message) => {
    const parts: string[] = [];
    if (msg.thinking) {
      parts.push(`> **Ход размышлений:**\n>\n${msg.thinking.split("\n").map((l) => `> ${l}`).join("\n")}\n`);
    }
    parts.push(msg.text || "");
    const blob = new Blob([parts.join("\n\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const base = (activeChat.title || "response").replace(/[^\wа-яА-ЯёЁ-]+/g, "_").slice(0, 30);
    a.href = url;
    a.download = `${base || "stroikomplekt"}-${msg.id}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportChat = () => {
    const lines: string[] = [`# ${activeChat.title}`, ""];
    for (const m of activeChat.messages) {
      if (!m.text && !m.thinking) continue;
      lines.push(m.role === "user" ? "## Вы" : "## Стройкомплект ИИ");
      if (m.attachments?.length) {
        lines.push(`**Вложения:** ${m.attachments.map((a) => `\`${a.name}\``).join(", ")}`, "");
      }
      if (m.thinking) {
        lines.push("<details>", "<summary>Ход размышлений</summary>", "", m.thinking, "", "</details>", "");
      }
      lines.push(m.text, "");
    }
    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const base = (activeChat.title || "chat").replace(/[^\wа-яА-ЯёЁ-]+/g, "_").slice(0, 30);
    a.href = url;
    a.download = `${base || "stroikomplekt-chat"}.md`;
    a.click();
    URL.revokeObjectURL(url);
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
    if (attachedFiles.length === 0) {
      fileInputRef.current?.click();
    }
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
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".txt,.md,.csv,.tsv,.json,.log,.pdf,.docx,.xlsx,.xls,.xml,.html,.js,.ts,.tsx,.py,.sql,.png,.jpg,.jpeg,.webp,.bmp,.tiff"
        style={{ display: "none" }}
        onChange={(e) => {
          if (e.target.files?.length) {
            handleFilesUpload(e.target.files);
            e.target.value = "";
          }
        }}
      />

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
            <button
              className="doc-package-btn"
              onClick={() => {
                setPkgInitialFile(null);
                setPkgModalOpen(true);
              }}
            >
              📦 Пакет: АТГ + Письмо + Смета
            </button>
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
      <main
        className="center-area"
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={(e) => {
          if (e.currentTarget === e.target) setIsDragging(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          if (e.dataTransfer.files?.length) {
            handleFilesUpload(e.dataTransfer.files);
          }
        }}
      >
        {isDragging && (
          <div className="drop-overlay">Отпустите файл, чтобы прикрепить документ (PDF, DOCX, XLSX, CSV, TXT)</div>
        )}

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
                      ? "Моделей нет. Скачай модель: ollama pull qwen3:14b"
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

          <div className="think-toggle-wrap" title="Показывать ход размышлений (для Qwen3)">
            <span>🧠 Размышления</span>
            <div
              className={`theme-switch ${enableThinking ? "on" : ""}`}
              onClick={() => setEnableThinking((v) => !v)}
              role="switch"
              aria-checked={enableThinking}
            >
              <div className="theme-knob" />
            </div>
          </div>

          {selectedAgent && (
  <div className="active-agent-badge">
    <span className="active-agent-text">
      {selectedAgent.icon} {selectedAgent.name}
    </span>
    <button
      className="active-agent-close"
      onClick={() => setSelectedAgentId(null)}
      title="Отключить агента и вернуться к обычному чату"
    >
      ×
    </button>
  </div>
)}

          <div className="theme-toggle-wrap">
            <span>Тема</span>
            <div
              className={`theme-switch ${isLightTheme ? "on" : ""}`}
              onClick={() => setIsLightTheme((v) => !v)}
              role="switch"
              aria-checked={isLightTheme}
              title="Переключить тему"
            >
              <div className="theme-knob" />
            </div>
          </div>

          <button className="topbar-export-btn" onClick={handleExportChat} title="Скачать весь чат в Markdown">
            ⬇ Экспорт .md
          </button>
        </header>

        <section className="messages-area">
          {activeChat.messages.map((msg) => (
            <div key={msg.id} className={`msg-row ${msg.role}`}>
              {msg.role === "ai" &&
                (msg.thinking || (isTyping && msg.id === lastAiMsgId)) && (
                  <details
                    className="thinking-box"
                    open={isTyping && msg.id === lastAiMsgId && !msg.text}
                  >
                    <summary className="thinking-summary">
                      <span>🧠 Ход размышлений</span>
                      <span className="thinking-meta">
                        {isTyping && msg.id === lastAiMsgId && !msg.text
                          ? "думает…"
                          : `${msg.thinking?.length || 0} симв.`}
                      </span>
                    </summary>
                    <div className="thinking-content">
                      {msg.thinking || "Модель обдумывает ответ..."}
                    </div>
                  </details>
                )}

              <div className={`msg-bubble ${msg.role}`}>
                {msg.attachments && msg.attachments.length > 0 && (
                  <div className="msg-attachments-list">
                    {msg.attachments.map((att, idx) => (
                      <span key={idx} className="msg-attachment-pill">
                        📄 {att.name} ({formatBytes(att.size)})
                      </span>
                    ))}
                  </div>
                )}

                {msg.role === "ai" ? (
                  <>
                    {msg.text ? (
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm]}
                        rehypePlugins={[rehypeHighlight]}
                      >
                        {msg.text}
                      </ReactMarkdown>
                    ) : isTyping && msg.id === lastAiMsgId ? (
                      msg.thinking ? "Формирует ответ..." : "Думает..."
                    ) : null}
                    {isTyping && msg.id === lastAiMsgId && msg.text && (
                      <span className="typing-cursor" />
                    )}
                  </>
                ) : (
                  msg.text
                )}
              </div>

              {msg.role === "ai" && msg.stoppedByLimit && (
                <div className="limit-badge">
                  ✂ Ответ обрезан по лимиту контекста (вход: {msg.promptTokens || "?"} ток., ответ: {msg.evalTokens || "?"} ток.)
                </div>
              )}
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

                {msg.role === "ai" && (
                  <button
                    className="msg-action-btn"
                    onClick={() => handleDownloadMessage(msg)}
                    title="Скачать ответ в .md"
                  >
                    ⬇ .md
                  </button>
                )}

                {msg.role === "ai" && msg.text && (
                  <button
                    className="msg-action-btn continue"
                    onClick={() => handleContinue(msg)}
                    title="Продолжить или дописать ответ"
                  >
                    ▶ Продолжить
                  </button>
                )}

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

        {(attachedFiles.length > 0 || isProcessingFiles) && (
          <div className="attachments-bar">
            {attachedFiles.map((f) => (
              <div key={f.id} className="attachment-chip">
                <span>
                  📄 {f.name} ({formatBytes(f.size)})
                  {f.detectedFormat ? ` • ${f.detectedFormat}` : ""}
                </span>
                <select
                  className="attachment-format-select"
                  defaultValue="auto"
                  onChange={(e) => handleReparseAttachment(f.id, e.target.value)}
                  title="Сменить формат разбора"
                >
                  <option value="auto">Авто</option>
                  <option value="xlsx">Таблица</option>
                  <option value="csv">CSV</option>
                  <option value="docx">Word</option>
                  <option value="pdf">PDF</option>
                  <option value="text">Текст</option>
                </select>
                {f.supported === false && <span className="attachment-warn">⚠ формат</span>}
                {f.items && f.items.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      if (f.file) {
                        setPkgInitialFile(f.file);
                        setPkgModalOpen(true);
                      }
                    }}
                    title="Открыть в пакете документов"
                    style={{ color: "var(--green)", fontSize: 11 }}
                  >
                    📦 В пакет
                  </button>
                )}
                <button
                  onClick={() => setAttachedFiles((prev) => prev.filter((x) => x.id !== f.id))}
                  title="Убрать файл"
                >
                  ×
                </button>
              </div>
            ))}
            {isProcessingFiles && <div className="attachment-chip">⏳ Читаю файл...</div>}
          </div>
        )}

        {fileError && <div className="file-error-banner">{fileError}</div>}

        <footer className="composer-bar">
          <button
            className="plus-circle-btn"
            onClick={() => fileInputRef.current?.click()}
            title="Прикрепить документ (XLSX, CSV, PDF, DOCX, TXT)"
          >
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
                  ? `Напишите сообщение для «${selectedAgent.name}» или перетащите файл...`
                  : "Напишите сообщение или перетащите документ (XLSX, PDF, DOCX, CSV)..."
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
              className={`composer-action-btn send ${input.trim() || attachedFiles.length > 0 ? "ready" : ""}`}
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

      <DocumentPackageModal
        open={pkgModalOpen}
        initialFile={pkgInitialFile}
        onClose={() => {
          setPkgModalOpen(false);
          setPkgInitialFile(null);
        }}
      />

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
