import type { ReactNode } from "react";
import { hrefFor } from "../route";
import { ProcessDiagram } from "./ProcessDiagram";

/** Shows the project's own documents. It knows only the Markdown they use, and never inserts raw HTML. */
export function Markdown({ text }: { text: string }) {
  const clean = text.replace(/\r/g, "").replace(/<!--[^]*?-->/g, "");
  const blocks = clean
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);
  return blocks.map((block, i) => <Block key={i} block={block} number={blocks.slice(0, i + 1).filter((b) => b.startsWith("|")).length} />);
}

/** `number` counts the tables so far, so that each has its own name. */
function Block({ block, number }: { block: string; number: number }) {
  if (block.startsWith("```mermaid")) return <ProcessDiagram />;
  const heading = /^(#{1,3}) (.*)$/.exec(block);
  if (heading) {
    const Tag = `h${heading[1]!.length}` as "h1" | "h2" | "h3";
    return <Tag>{inline(heading[2]!)}</Tag>;
  }
  const lines = block.split("\n");
  if (block.startsWith("|")) return <Table lines={lines} number={number} />;
  if (block.startsWith("- ")) {
    return (
      <ul>
        {lines.map((line) => (
          <li key={line}>{inline(line.slice(2))}</li>
        ))}
      </ul>
    );
  }
  if (block.startsWith("> ")) return <blockquote>{inline(block.replace(/^> /gm, ""))}</blockquote>;
  return (
    <p>
      {lines.map((line, i) => (
        <span key={i} className="line">
          {inline(line)}{" "}
        </span>
      ))}
    </p>
  );
}

function Table({ lines, number }: { lines: string[]; number: number }) {
  const cells = (line: string) => line.split("|").slice(1, -1).map((cell) => cell.trim());
  const [head, , ...rows] = lines;
  const names = cells(head!);
  return (
    <div className="scroll" tabIndex={0} role="region" aria-label={`Table ${number}: ${names.filter(Boolean).join(", ")}`}>
      <table>
        <thead>
          <tr>
            {names.map((name, i) => (
              <th key={i} scope="col">
                {inline(name)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {cells(row).map((cell, j) => (
                <td key={j}>{inline(cell)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Bold, and links between the documents. */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/).map((part, i) => {
    if (part.startsWith("**")) return <strong key={i}>{part.slice(2, -2)}</strong>;
    const link = /^\[([^\]]+)\]\(([\w-]+)\.md\)$/.exec(part);
    if (link) {
      return (
        <a key={i} href={hrefFor(`documents/${link[2]}`)}>
          {link[1]!.replace(/\.md$/, "")}
        </a>
      );
    }
    return part.replace(/<br\/>/g, " ");
  });
}
