import { ChatOpenAI } from "@langchain/openai";
import { ChatGroq } from "@langchain/groq";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import type { Field } from "./schemas/field.schema";
import { FieldSchema } from "./schemas/field.schema";

const SYSTEM_PROMPT = `You are a form field generator. The user will describe a form field in natural language (e.g. "Add a required phone field", "Number field for age, min 0 max 120").
Respond with ONLY a single JSON object for one form field. No markdown, no code block, no explanation.

Allowed field types and their properties:
- type "text": name (string, unique id like "phone" or "field_1"), label (string), placeholder (optional string), required (boolean), minLength (optional number), maxLength (optional number)
- type "number": name, label, placeholder (optional), required (boolean), min (optional number), max (optional number), step (optional number)
- type "textarea": name, label, placeholder (optional), required (boolean), minLength (optional), maxLength (optional), rows (optional number, default 3)

Use "name" as a short snake_case identifier. Ensure it does not duplicate any of the existing names provided in the context.
Return only valid JSON.`;

function parseAndValidateContent(content: string, existingNames: string[]): Field {
  let jsonStr = content.trim();
  const codeBlock = content.match(/^```(?:json)?\s*([\s\S]*?)```$/);
  if (codeBlock) {
    jsonStr = codeBlock[1].trim();
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonStr);
  } catch {
    throw new Error("AI returned invalid JSON");
  }
  const result = FieldSchema.safeParse(parsed);
  if (!result.success) {
    throw new Error(`Invalid field schema: ${result.error.message}`);
  }
  let field = result.data;
  const namesSet = new Set(existingNames.map((n) => n.toLowerCase()));
  if (namesSet.has(field.name.toLowerCase())) {
    field = { ...field, name: `field_${existingNames.length + 1}` } as Field;
  }
  return field;
}

function isRetryableError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    msg.includes("429") ||
    msg.includes("quota") ||
    msg.includes("exceeded") ||
    msg.includes("401") ||
    msg.includes("invalid") ||
    msg.includes("rate limit")
  );
}

export async function suggestFieldFromPrompt(
  message: string,
  existingNames: string[] = []
): Promise<Field> {
  const existingHint =
    existingNames.length > 0
      ? ` Existing field names (do not reuse): ${existingNames.join(", ")}.`
      : "";
  const userContent = `${message}${existingHint} Return only the JSON object.`;

  const openaiKey = process.env.OPENAI_API_KEY;
  const groqKey = process.env.GROQ_API_KEY;

  if (!openaiKey && !groqKey) {
    throw new Error(
      "No API key. Add OPENAI_API_KEY or (free) GROQ_API_KEY in .env. Get Groq key: https://console.groq.com"
    );
  }

  const messages = [
    new SystemMessage(SYSTEM_PROMPT),
    new HumanMessage(userContent),
  ];

  // 1. Спробувати OpenAI (LangChain.js)
  if (openaiKey) {
    try {
      const model = new ChatOpenAI({
        apiKey: openaiKey,
        model: "gpt-4o-mini",
        temperature: 0.3,
      });
      const response = await model.invoke(messages);
      const content =
        typeof response.content === "string"
          ? response.content
          : String(response.content ?? "");
      if (!content.trim()) throw new Error("Empty response from AI");
      return parseAndValidateContent(content.trim(), existingNames);
    } catch (err) {
      const lastError = err instanceof Error ? err : new Error(String(err));
      if (!isRetryableError(lastError) || !groqKey) {
        if (isRetryableError(lastError)) {
          throw new Error(
            "OpenAI quota exceeded or invalid key. Add free GROQ_API_KEY (https://console.groq.com) to .env and restart."
          );
        }
        throw lastError;
      }
      // Fall through to Groq
    }
  }

  // 2. Fallback на Groq (LangChain.js)
  if (groqKey) {
    try {
      const model = new ChatGroq({
        apiKey: groqKey,
        model: "llama-3.3-70b-versatile",
        temperature: 0.3,
      });
      const response = await model.invoke(messages);
      const content =
        typeof response.content === "string"
          ? response.content
          : String(response.content ?? "");
      if (!content.trim()) throw new Error("Empty response from AI");
      return parseAndValidateContent(content.trim(), existingNames);
    } catch (err) {
      const lastError = err instanceof Error ? err : new Error(String(err));
      throw new Error(
        `Groq failed: ${lastError.message}. Check GROQ_API_KEY at https://console.groq.com`
      );
    }
  }

  throw new Error("AI provider failed");
}
