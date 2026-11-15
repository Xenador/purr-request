import { Fragment, type ReactNode } from 'react';

/**
 * Tiny, safe renderer for task notes (TASK-02): **bold**, *italic*, `code`,
 * [links](https://…) and bare https:// URLs. Builds React elements — never HTML
 * strings — so notes can't inject markup.
 */
const INLINE =
  /(`[^`\n]+`)|(\*\*[^*\n]+\*\*)|(\*[^*\n]+\*|_[^_\n]+_)|(\[[^\]\n]+\]\((https?:\/\/[^)\s]+)\))|(https?:\/\/[^\s)]+)/g;

function inline(text: string, keyBase: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let i = 0;
  for (const m of text.matchAll(INLINE)) {
    const idx = m.index ?? 0;
    if (idx > last) out.push(text.slice(last, idx));
    const k = `${keyBase}-${i++}`;
    const [whole, code, bold, italic, link, linkHref, bare] = m;
    if (code)
      out.push(
        <code key={k} className="rounded bg-chip px-1 font-mono text-[0.9em]">
          {code.slice(1, -1)}
        </code>,
      );
    else if (bold) out.push(<strong key={k}>{bold.slice(2, -2)}</strong>);
    else if (italic) out.push(<em key={k}>{italic.slice(1, -1)}</em>);
    else if (link && linkHref) {
      const label = link.slice(1, link.indexOf(']'));
      out.push(
        <a
          key={k}
          href={linkHref}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="text-accent-2 underline underline-offset-2"
        >
          {label}
        </a>,
      );
    } else if (bare) {
      out.push(
        <a
          key={k}
          href={bare}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="text-accent-2 underline underline-offset-2 break-all"
        >
          {bare}
        </a>,
      );
    } else out.push(whole);
    last = idx + whole.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function Markdown({ text }: { text: string }) {
  const paragraphs = text.split(/\n{2,}/);
  return (
    <>
      {paragraphs.map((p, pi) => (
        <p key={pi} className="mb-2 last:mb-0 whitespace-pre-wrap break-words">
          {p.split('\n').map((line, li) => (
            <Fragment key={li}>
              {li > 0 && <br />}
              {inline(line, `${pi}-${li}`)}
            </Fragment>
          ))}
        </p>
      ))}
    </>
  );
}
