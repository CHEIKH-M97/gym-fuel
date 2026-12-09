// Gemini normally returns its reasoning as separate "thought" steps, which are never shown.
// Now and then the model writes it into the answer itself, starting with "Thinking Process:".

const LEAK = /^\W*(?:thinking|thought) process\W*(?:\n|$)/i
/** Where notes and answer were glued together: "…bullet points.Here is your plan". */
const SEAM = /[a-z)][.!?]["'”’*_)]*(?=["“*_#]*[A-Z])/g
const ANSWER_LABEL = /\n\W*final (?:answer|response|reply|output)\W*\n/gi
const OPENING = /\n(?=\W*Here(?:\s+(?:is|are)|['’]s)\b)/g

export const hasLeakedThinking = (text: string) => LEAK.test(text)

/** Remove leaked reasoning. Returns the text unchanged when there is none, or when the answer can't be told apart. */
export function cleanReply(text: string): string {
  if (!LEAK.test(text)) return text
  for (const marker of [ANSWER_LABEL, SEAM, OPENING]) {
    for (const m of text.matchAll(marker)) {
      const answer = text.slice(m.index + m[0].length).trim()
      if (answer.length >= 20) return answer
    }
  }
  return text
}

/** Same, for a reply that arrived in pieces: a piece that is all reasoning is dropped whole. */
export function cleanParts(parts: string[]): string {
  if (parts.length > 1 && LEAK.test(parts[0])) {
    const rest = parts.slice(1).join('').trim()
    if (rest) return cleanReply(rest)
  }
  return cleanReply(parts.join(''))
}
