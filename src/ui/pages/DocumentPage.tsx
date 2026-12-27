import { hrefWithChoices } from "../route";
import { Markdown } from "../parts/Markdown";
import { DOCUMENTS } from "./documents";

export default function DocumentPage({ slug }: { slug: string }) {
  const document = DOCUMENTS.find((d) => d.slug === slug);
  return (
    <main className="document">
      <p>
        <a href={hrefWithChoices("method")}>Back to Method</a>
      </p>
      {document ? <Markdown text={document.text} /> : <h1>This paper is not in the folder</h1>}
    </main>
  );
}
