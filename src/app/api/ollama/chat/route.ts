async function callOllama(body: Record<string, unknown>, signal: AbortSignal) {
  return fetch("http://localhost:11434/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
}

export async function POST(req: Request) {
  try {
    const { model, messages, systemPrompt, think, numCtx } = await req.json();
    if (!model) return new Response("Модель не выбрана", { status: 400 });

    const ollamaMessages = systemPrompt
      ? [{ role: "system", content: systemPrompt }, ...messages]
      : messages;

    const baseBody: Record<string, unknown> = {
      model,
      messages: ollamaMessages,
      stream: true,
      options: {
        num_ctx: typeof numCtx === "number" ? numCtx : 40960,
        temperature: 0.3,
      },
    };

    const timeoutSignal = AbortSignal.timeout(600000); // 10 минут
    const combinedSignal =
      typeof AbortSignal.any === "function"
        ? AbortSignal.any([req.signal, timeoutSignal])
        : timeoutSignal;

    let res = await callOllama(
      think ? { ...baseBody, think: true } : baseBody,
      combinedSignal
    );

    if (!res.ok && think) {
      const errText = await res.text().catch(() => "");
      if (res.status === 400 || errText.toLowerCase().includes("think")) {
        res = await callOllama(baseBody, combinedSignal);
      } else {
        return new Response(errText, { status: 502 });
      }
    }

    if (!res.ok || !res.body) {
      const errText = await res.text().catch(() => "");
      return new Response(errText || "Ошибка Ollama", { status: 502 });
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
                const json = JSON.parse(line);
                if (json.error) {
                  controller.enqueue(
                    encoder.encode(JSON.stringify({ type: "error", message: json.error }) + "\n")
                  );
                }
                const thinking = json.message?.thinking;
                const content = json.message?.content;
                if (thinking) {
                  controller.enqueue(
                    encoder.encode(JSON.stringify({ type: "thinking", text: thinking }) + "\n")
                  );
                }
                if (content) {
                  controller.enqueue(
                    encoder.encode(JSON.stringify({ type: "content", text: content }) + "\n")
                  );
                }
                if (json.done === true) {
                  controller.enqueue(
                    encoder.encode(
                      JSON.stringify({
                        type: "done",
                        reason: json.done_reason || "stop",
                        promptTokens: json.prompt_eval_count || 0,
                        evalTokens: json.eval_count || 0,
                      }) + "\n"
                    )
                  );
                }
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
      headers: {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "no-cache",
      },
    });
  } catch (err) {
    if ((err as { name?: string })?.name === "AbortError") {
      return new Response("Генерация остановлена или истёк таймаут", { status: 499 });
    }
    return new Response("Ollama недоступна на localhost:11434", { status: 500 });
  }
}
