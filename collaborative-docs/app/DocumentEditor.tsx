"use client";

import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  Bold,
  Heading1,
  Heading2,
  Italic,
  List,
  Quote,
  Underline as UnderlineIcon,
} from "lucide-react";

type DocumentEditorProps = {
  documentId: string;
  content: string;
  onChange: (content: string) => void;
};

export default function DocumentEditor({
  documentId,
  content,
  onChange,
}: DocumentEditorProps) {
  const editor = useEditor(
    {
      extensions: [StarterKit],
      content,
      immediatelyRender: false,
      onUpdate: ({ editor: currentEditor }) => {
        onChange(currentEditor.getHTML());
      },
    },
    [documentId],
  );

  return (
    <>
      <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 bg-slate-50 px-5 py-2 sm:px-8">
        <ToolbarButton
          label="Bold"
          active={editor?.isActive("bold") ?? false}
          onClick={() => editor?.chain().focus().toggleBold().run()}
        >
          <Bold size={17} aria-hidden="true" />
        </ToolbarButton>
        <ToolbarButton
          label="Italic"
          active={editor?.isActive("italic") ?? false}
          onClick={() => editor?.chain().focus().toggleItalic().run()}
        >
          <Italic size={17} aria-hidden="true" />
        </ToolbarButton>
        <ToolbarButton
          label="Underline"
          active={editor?.isActive("underline") ?? false}
          onClick={() => editor?.chain().focus().toggleUnderline().run()}
        >
          <UnderlineIcon size={17} aria-hidden="true" />
        </ToolbarButton>
        <span className="mx-1 h-6 border-l border-slate-300" />
        <ToolbarButton
          label="Heading 1"
          active={editor?.isActive("heading", { level: 1 }) ?? false}
          onClick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()}
        >
          <Heading1 size={18} aria-hidden="true" />
        </ToolbarButton>
        <ToolbarButton
          label="Heading 2"
          active={editor?.isActive("heading", { level: 2 }) ?? false}
          onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
        >
          <Heading2 size={18} aria-hidden="true" />
        </ToolbarButton>
        <ToolbarButton
          label="Bullet list"
          active={editor?.isActive("bulletList") ?? false}
          onClick={() => editor?.chain().focus().toggleBulletList().run()}
        >
          <List size={18} aria-hidden="true" />
        </ToolbarButton>
        <ToolbarButton
          label="Block quote"
          active={editor?.isActive("blockquote") ?? false}
          onClick={() => editor?.chain().focus().toggleBlockquote().run()}
        >
          <Quote size={17} aria-hidden="true" />
        </ToolbarButton>
      </div>
      <div className="document-editor px-5 py-8 sm:px-12">
        <EditorContent editor={editor} />
      </div>
    </>
  );
}

type ToolbarButtonProps = {
  label: string;
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
};

function ToolbarButton({
  label,
  active,
  onClick,
  children,
}: ToolbarButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      title={label}
      onClick={onClick}
      className={`rounded-md p-2 transition-colors ${
        active
          ? "bg-blue-100 text-blue-700"
          : "text-slate-600 hover:bg-white hover:text-slate-900"
      }`}
    >
      {children}
    </button>
  );
}
