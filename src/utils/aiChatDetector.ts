import type { AiChatTurn, DetectedAiAppName, DetectedAiChat } from '../types/vault';

const APP_SIGNATURES: Array<{ app: DetectedAiAppName; patterns: RegExp[] }> = [
  {
    app: 'ChatGPT',
    patterns: [/chatgpt\.com/i, /chat\.openai\.com/i, /\bChatGPT said:/i, /\bChatGPT\b/],
  },
  {
    app: 'Claude',
    patterns: [/claude\.ai/i, /\bClaude said:/i, /\bAnthropic\b/i, /^Claude:\s/m],
  },
  {
    app: 'Gemini',
    patterns: [/gemini\.google\.com/i, /g\.co\/gemini/i, /\bGemini said:/i, /^Gemini:\s/m],
  },
  {
    app: 'Perplexity',
    patterns: [/perplexity\.ai/i, /\bPerplexity\b/i, /\bSources:\s*\n\s*\[\d+\]/m],
  },
  {
    app: 'DeepSeek',
    patterns: [/chat\.deepseek\.com/i, /\bDeepSeek\b/i, /<think>[\s\S]*?<\/think>/i],
  },
  {
    app: 'Copilot',
    patterns: [/copilot\.microsoft\.com/i, /\bMicrosoft Copilot\b/i],
  },
  {
    app: 'Grok',
    patterns: [/grok\.com/i, /x\.com\/i\/grok/i, /\bGrok\b/],
  },
];

export function detectAiAppName(text: string, url?: string): DetectedAiAppName | null {
  const combined = `${url || ''}\n${text}`;
  for (const sig of APP_SIGNATURES) {
    if (sig.patterns.some((re) => re.test(combined))) {
      return sig.app;
    }
  }
  // Heuristic: explicit Prompt/User + Assistant/Response structure
  if (
    /^(?:You|User|Me|Prompt|Human|Q)\s*(?:said)?:/im.test(text) &&
    /^(?:Assistant|AI|Model|Bot|Response|Answer|A)\s*(?:said)?:/im.test(text)
  ) {
    return 'AI Assistant';
  }
  return null;
}

export function parseAiChatTurns(raw: string): AiChatTurn[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];

  // Try JSON chat export format (supports array of {role, content}, Claude chat_messages, and ChatGPT mapping)
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      const turns: AiChatTurn[] = [];

      // ChatGPT conversations.json mapping format
      const chatGptObj = Array.isArray(parsed) && parsed[0]?.mapping ? parsed[0] : parsed;
      if (chatGptObj && typeof chatGptObj === 'object' && chatGptObj.mapping) {
        const nodes = Object.values(chatGptObj.mapping as Record<string, { message?: { author?: { role?: string }; content?: { parts?: unknown[] }; create_time?: number } }>);
        nodes
          .filter((n) => n?.message?.content?.parts?.length)
          .sort((a, b) => (a.message?.create_time || 0) - (b.message?.create_time || 0))
          .forEach((n) => {
            const roleStr = String(n.message?.author?.role || '').toLowerCase();
            if (roleStr === 'system') return;
            const text = (n.message?.content?.parts || [])
              .filter((p): p is string => typeof p === 'string')
              .join('\n')
              .trim();
            if (text) {
              turns.push({ role: roleStr === 'user' ? 'input' : 'output', text });
            }
          });
        if (turns.length > 0) return turns;
      }

      const arr = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed.chat_messages)
        ? parsed.chat_messages
        : Array.isArray(parsed.messages)
        ? parsed.messages
        : Array.isArray(parsed.conversation)
        ? parsed.conversation
        : null;
      if (arr) {
        for (const item of arr) {
          if (!item || typeof item !== 'object') continue;
          const textVal =
            typeof item.content === 'string'
              ? item.content
              : typeof item.text === 'string'
              ? item.text
              : Array.isArray(item.content)
              ? item.content
                  .map((p: { text?: string }) => (typeof p === 'string' ? p : p?.text || ''))
                  .join('\n')
              : '';
          if (textVal.trim()) {
            const roleStr = String(item.role || item.sender || '').toLowerCase();
            turns.push({
              role:
                roleStr.includes('user') || roleStr.includes('human') || roleStr.includes('input')
                  ? 'input'
                  : 'output',
              text: textVal.trim(),
            });
          }
        }
        if (turns.length > 0) return turns;
      }
    } catch {
      // fall through to text parser
    }
  }

  // Speaker-prefixed transcript parser
  const lines = trimmed.split(/\r?\n/);
  const turns: AiChatTurn[] = [];
  let currentRole: 'input' | 'output' | null = null;
  let buffer: string[] = [];

  const flush = () => {
    const content = buffer.join('\n').trim();
    if (content && currentRole) {
      turns.push({ role: currentRole, text: content });
    }
    buffer = [];
  };

  const userMarker =
    /^(?:\*\*)?(?:You said|You|User|Human|Prompt|Question|Me)(?:\*\*)?:\s*(.*)$/i;
  const aiMarker =
    /^(?:\*\*)?(?:ChatGPT said|ChatGPT|Claude said|Claude|Gemini said|Gemini|Perplexity|DeepSeek|Copilot|Grok|Assistant|AI|Response|Answer)(?:\*\*)?:\s*(.*)$/i;

  for (const line of lines) {
    const uMatch = line.match(userMarker);
    if (uMatch) {
      flush();
      currentRole = 'input';
      if (uMatch[1].trim()) buffer.push(uMatch[1].trim());
      continue;
    }
    const aMatch = line.match(aiMarker);
    if (aMatch) {
      flush();
      currentRole = 'output';
      if (aMatch[1].trim()) buffer.push(aMatch[1].trim());
      continue;
    }
    if (!currentRole) {
      currentRole = 'output';
    }
    buffer.push(line);
  }
  flush();

  // If only a single unstructured block was shared, split first short paragraph as prompt if it looks like a question
  if (turns.length === 1 && turns[0].role === 'output') {
    const paras = trimmed.split(/\n{2,}/);
    if (paras.length >= 2 && paras[0].length < 220 && /\?|explain|how|what|why|write|solve|compare/i.test(paras[0])) {
      return [
        { role: 'input', text: paras[0].trim() },
        { role: 'output', text: paras.slice(1).join('\n\n').trim() },
      ];
    }
  }

  return turns;
}

export function detectAndParseAiChat(
  text: string,
  titleHint?: string,
  urlHint?: string,
  forceParse = false
): DetectedAiChat | null {
  const cleanText = text.trim();
  if (cleanText.length < 18 && !urlHint) return null;

  const detectedApp = detectAiAppName(cleanText, urlHint);
  if (!detectedApp && !forceParse) return null;

  const app: DetectedAiAppName = detectedApp || 'AI Assistant';
  const turns = parseAiChatTurns(cleanText);
  if (turns.length === 0) return null;

  const firstPrompt = turns.find((t) => t.role === 'input')?.text || turns[0].text;
  const cleanSnippet = firstPrompt
    .replace(/[#*_`[\]\n]+/g, ' ')
    .trim()
    .slice(0, 48);

  const suggestedTitle =
    (titleHint && titleHint.trim().length > 2 ? titleHint.trim() : `${app} — ${cleanSnippet}`)
      .replace(/[\\/:*?"<>|]/g, '')
      .trim();

  return {
    id: `aichat-${Date.now()}`,
    app,
    sourceUrl: urlHint,
    suggestedTitle,
    turns,
    rawText: cleanText,
    detectedAt: Date.now(),
  };
}

function localDateIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function yamlQuote(val: string): string {
  return JSON.stringify(val);
}

export function formatAiChatAsMarkdown(chat: DetectedAiChat, course = 'AI Research'): string {
  const date = localDateIso();
  const tagSlug = chat.app.toLowerCase().replace(/\s+/g, '-');

  const body = chat.turns
    .map((t, idx) => {
      if (t.role === 'input') {
        return `> [!INFO] Input Prompt ${Math.floor(idx / 2) + 1}\n> ${t.text
          .split('\n')
          .join('\n> ')}`;
      }
      return `### ${chat.app} Output\n\n${t.text}`;
    })
    .join('\n\n');

  return `---
title: ${yamlQuote(chat.suggestedTitle)}
course: ${yamlQuote(course)}
source: ${yamlQuote(chat.app)}
date: ${date}
tags: [ai-chat, ${tagSlug}, study]
---

# ${chat.suggestedTitle}

> [!NOTE] Captured from ${chat.app}
> Saved on ${date}${chat.sourceUrl ? ` · [Original Thread](${chat.sourceUrl})` : ''}

${body}

---

## Key Takeaways
- [ ] Review captured ${chat.app} answer and verify formulas @due(${date})
`;
}

export function formatAiChatAsAppendBlock(chat: DetectedAiChat): string {
  const header = `\n\n---\n\n## Captured ${chat.app} Exchange (${localDateIso()})\n\n`;
  const turns = chat.turns
    .map((t) =>
      t.role === 'input'
        ? `> [!INFO] Prompt\n> ${t.text.split('\n').join('\n> ')}`
        : t.text
    )
    .join('\n\n');
  return `${header}${turns}\n`;
}
