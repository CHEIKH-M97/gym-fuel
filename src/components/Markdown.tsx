import type { ReactNode } from 'react'

type Block = { kind: 'p'; lines: string[] } | { kind: 'ul' | 'ol'; items: string[] }

const BULLET = /^\s*[-*•]\s+/
const NUMBER = /^\s*\d+[.)]\s+/

/**
 * Renders the small subset of Markdown the coach uses: paragraphs, bullet and
 * numbered lists, headings (as bold lines), **bold** and *italic*.
 * Builds React elements (no HTML injection).
 */
export default function Markdown({ text }: { text: string }) {
  const blocks: Block[] = []
  for (const rawLine of text.split('\n')) {
    const line = rawLine.trimEnd()
    const last = blocks.at(-1)
    if (!line.trim()) {
      blocks.push({ kind: 'p', lines: [] })
      continue
    }
    const listKind = BULLET.test(line) ? 'ul' : NUMBER.test(line) ? 'ol' : null
    if (listKind) {
      const item = line.replace(listKind === 'ul' ? BULLET : NUMBER, '')
      if (last?.kind === listKind) last.items.push(item)
      else blocks.push({ kind: listKind, items: [item] })
      continue
    }
    const heading = /^#{1,6}\s+(.*)$/.exec(line)
    const content = heading ? `**${heading[1].replace(/\*\*/g, '')}**` : line.trim()
    if (last?.kind === 'p' && !heading) last.lines.push(content)
    else blocks.push({ kind: 'p', lines: [content] })
  }

  return (
    <div className="space-y-2 leading-relaxed">
      {blocks.map((b, i) => {
        if (b.kind === 'p') {
          if (!b.lines.length) return null
          return (
            <p key={i}>
              {b.lines.map((l, j) => (
                <span key={j}>
                  {j > 0 && <br />}
                  {inline(l)}
                </span>
              ))}
            </p>
          )
        }
        const List = b.kind
        return (
          <List key={i} className={`space-y-1 pl-5 ${b.kind === 'ul' ? 'list-disc' : 'list-decimal'} marker:text-neutral-500`}>
            {b.items.map((it, j) => (
              <li key={j}>{inline(it)}</li>
            ))}
          </List>
        )
      })}
    </div>
  )
}

function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\*[^*\s][^*]*\*)/g).map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4)
      return (
        <strong key={i} className="font-semibold text-neutral-50">
          {part.slice(2, -2)}
        </strong>
      )
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) return <em key={i}>{part.slice(1, -1)}</em>
    return part
  })
}
