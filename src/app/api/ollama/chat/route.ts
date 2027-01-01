export async function POST(req: Request) {
  try {
    const { model, messages, systemPrompt } = await req.json();
    if (!model) return new Response("Модель не выбрана", { status: 400 });

    const body = systemPrompt
      ? [{ role: "system", content: systemPrompt }, ...messages]
      : messages;

    const res = await fetch("http://localhost:11434/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model, messages: body, stream: true }),
      signal: req.signal,
    });

    if (!res.ok || !res.body) {
      return new Response(await res.text(), { status: 502 });
    }

    const encoder = new TextEncoder();
    const decoder = new TextDecoder();
    const reader = res.body.getReader();
    let buf = "";

    const stream = new ReadableStream({
      async pull(controller) {
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) {
              controller.close();
              return;
            }
            buf += decoder.decode(value, { stream: true });
            const lines = buf.split("\n");
            buf = lines.pop() || "";
            for (const line of lines) {
              if (!line.trim()) continue;
              try {
                const content = JSON.parse(line).message?.content;
                if (content) controller.enqueue(encoder.encode(content));
              } catch {}
            }
          }
        } catch {
          try { controller.close(); } catch {}
        }
      },
      cancel() {
        reader.cancel().catch(() => {});
      },
    });

    return new Response(stream, {
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  } catch {
    return new Response("Ollama недоступна или запрос отменён", { status: 500 });
  }
}
