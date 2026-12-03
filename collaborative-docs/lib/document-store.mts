export type DocumentRecord = {
  id: string;
  title: string;
  content: string;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
};

export type DocumentRow = {
  id: string;
  title: string;
  content: string;
  owner_id: string;
  created_at: string;
  updated_at: string;
};

export type SharedUser = {
  userId: string;
  email: string;
  displayName: string;
};

export function mapDocumentRow(row: DocumentRow): DocumentRecord {
  return {
    id: row.id,
    title: row.title,
    content: row.content,
    ownerId: row.owner_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function markdownInline(text: string): string {
  return escapeHtml(text)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>");
}

export function importFileContent(text: string, fileName: string): string {
  if (!fileName.toLowerCase().endsWith(".md")) {
    return text
      .split(/\r?\n/)
      .map((line) => (line ? `<p>${escapeHtml(line)}</p>` : "<p></p>"))
      .join("");
  }

  const output: string[] = [];
  let listItems: string[] = [];

  const flushList = () => {
    if (listItems.length > 0) {
      output.push(`<ul>${listItems.join("")}</ul>`);
      listItems = [];
    }
  };

  for (const line of text.split(/\r?\n/)) {
    const listItem = line.match(/^\s*[-*]\s+(.+)$/);
    if (listItem) {
      listItems.push(`<li>${markdownInline(listItem[1])}</li>`);
      continue;
    }

    flushList();
    if (!line.trim()) {
      continue;
    }

    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    const quote = line.match(/^>\s?(.*)$/);
    if (heading) {
      const level = heading[1].length;
      output.push(`<h${level}>${markdownInline(heading[2])}</h${level}>`);
    } else if (quote) {
      output.push(`<blockquote><p>${markdownInline(quote[1])}</p></blockquote>`);
    } else {
      output.push(`<p>${markdownInline(line)}</p>`);
    }
  }

  flushList();
  return output.join("") || "<p></p>";
}
