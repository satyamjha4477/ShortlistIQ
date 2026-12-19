import { createHash } from "node:crypto";
import mammoth from "mammoth";
import { extractText } from "unpdf";

export interface ParsedResume {
  rawText: string;
  contentHash: string;
  parseWarning: string | null;
}

const MAX_TEXT_CHARS = 30000;

function normalizeText(input: string): string {
  return input
    .replace(/\u0000/g, "")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function hashContent(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

export async function parseResumeBuffer(
  buffer: Buffer,
  fileName: string,
  mimeType?: string,
): Promise<ParsedResume> {
  const lower = fileName.toLowerCase();
  let extracted = "";
  let parseWarning: string | null = null;

  if (lower.endsWith(".pdf") || mimeType === "application/pdf") {
    const result = await extractText(new Uint8Array(buffer), { mergePages: true });
    extracted = Array.isArray(result.text) ? result.text.join("\n") : result.text;
  } else if (
    lower.endsWith(".docx") ||
    mimeType ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    const result = await mammoth.extractRawText({ buffer });
    extracted = result.value;
  } else if (
    lower.endsWith(".txt") ||
    lower.endsWith(".md") ||
    mimeType?.startsWith("text/")
  ) {
    extracted = buffer.toString("utf-8");
  } else {
    throw new Error("Unsupported file type. Upload PDF, DOCX, or TXT resumes.");
  }

  let rawText = normalizeText(extracted);

  if (rawText.length < 120) {
    parseWarning =
      "Very little selectable text was extracted. This file may be a scanned image PDF — double-check the resume manually.";
  }

  if (rawText.length > MAX_TEXT_CHARS) {
    rawText = rawText.slice(0, MAX_TEXT_CHARS);
    parseWarning = parseWarning
      ? `${parseWarning} Resume text was truncated to ${MAX_TEXT_CHARS} characters.`
      : `Resume text was truncated to ${MAX_TEXT_CHARS} characters for screening.`;
  }

  if (!rawText) {
    throw new Error(
      "Could not extract any text from this file. If it is a scanned PDF, export a text-based PDF or DOCX.",
    );
  }

  return {
    rawText,
    contentHash: hashContent(rawText),
    parseWarning,
  };
}

export function redactForBlindScreening(rawText: string): string {
  const lines = rawText.split("\n");

  // Mask likely candidate name on the opening header lines
  const maskedLines = lines.map((line, index) => {
    const trimmed = line.trim();
    if (
      index < 3 &&
      trimmed.length > 1 &&
      trimmed.length <= 50 &&
      !/[@|http|www|summary|experience|education|skills|projects]/i.test(trimmed) &&
      /^[A-Za-z][A-Za-z .'-]+$/.test(trimmed)
    ) {
      return "[REDACTED CANDIDATE NAME]";
    }
    return line;
  });

  return maskedLines
    .join("\n")
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[REDACTED EMAIL]")
    .replace(/(\+?\d[\d\s().-]{8,}\d)/g, "[REDACTED PHONE]")
    .replace(/https?:\/\/(www\.)?(linkedin\.com|github\.com|x\.com|twitter\.com)\/[^\s)]+/gi, "[REDACTED PROFILE URL]")
    .replace(/\b(he\/him|she\/her|they\/them)\b/gi, "[REDACTED PRONOUNS]");
}