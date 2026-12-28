/** 見出しが語の途中で折り返さないように、文節ごとに区切って出す */
export function Phrases({ parts }: { parts: string[] }) {
  return parts.map((part) => (
    <span key={part} className="inline-block">
      {part}
    </span>
  ))
}
