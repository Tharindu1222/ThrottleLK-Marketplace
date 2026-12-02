'use client';

import { useRef, useState, type ReactNode } from 'react';
import type { Editor } from '@tiptap/react';
import { useEditorState } from '@tiptap/react';
import {
  ColorPicker,
  HIGHLIGHT_COLORS,
  TEXT_COLORS,
} from './color-picker';

type BlockValue = 'paragraph' | 'h2' | 'h3' | 'h4';

const SAFE_LINK_RE = /^(https?:\/\/|mailto:)/i;

function ToolButton({
  label,
  active,
  disabled,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active ?? false}
      disabled={disabled}
      className={`article-tool-btn ${active ? 'is-active' : ''}`}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function Divider() {
  return (
    <span
      aria-hidden="true"
      className="mx-1 h-5 w-px shrink-0 bg-[var(--admin-border-strong)]"
    />
  );
}

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export function EditorToolbar({
  editor,
  onUploadImage,
  disabled,
}: {
  editor: Editor;
  onUploadImage: (file: File) => Promise<string>;
  disabled?: boolean;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      let block: BlockValue = 'paragraph';
      if (e.isActive('heading', { level: 2 })) block = 'h2';
      else if (e.isActive('heading', { level: 3 })) block = 'h3';
      else if (e.isActive('heading', { level: 4 })) block = 'h4';
      const textStyle = e.getAttributes('textStyle') as { color?: string | null };
      const highlight = e.getAttributes('highlight') as { color?: string | null };
      return {
        block,
        bold: e.isActive('bold'),
        italic: e.isActive('italic'),
        underline: e.isActive('underline'),
        strike: e.isActive('strike'),
        left: e.isActive({ textAlign: 'left' }),
        center: e.isActive({ textAlign: 'center' }),
        right: e.isActive({ textAlign: 'right' }),
        justify: e.isActive({ textAlign: 'justify' }),
        bulletList: e.isActive('bulletList'),
        orderedList: e.isActive('orderedList'),
        blockquote: e.isActive('blockquote'),
        link: e.isActive('link'),
        color: textStyle.color ?? null,
        highlightColor: e.isActive('highlight') ? (highlight.color ?? null) : null,
        canUndo: e.can().undo(),
        canRedo: e.can().redo(),
      };
    },
  });

  function setBlock(value: BlockValue) {
    const chain = editor.chain().focus();
    if (value === 'paragraph') chain.setParagraph().run();
    else
      chain
        .setHeading({ level: Number(value.slice(1)) as 2 | 3 | 4 })
        .run();
  }

  function onLink() {
    setNotice(null);
    const previous = (editor.getAttributes('link').href as string | undefined) ?? '';
    const input = window.prompt('Link URL (https://… or mailto:…)', previous);
    if (input === null) return;
    const url = input.trim();
    if (!url) {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }
    if (!SAFE_LINK_RE.test(url)) {
      setNotice('Links must start with http://, https:// or mailto:');
      return;
    }
    editor
      .chain()
      .focus()
      .extendMarkRange('link')
      .setLink({ href: url, target: '_blank', rel: 'noopener noreferrer nofollow' })
      .run();
  }

  async function onImageFile(file: File) {
    setNotice(null);
    setUploading(true);
    try {
      const src = await onUploadImage(file);
      const alt = window.prompt('Image description (alt text)', '') ?? '';
      editor
        .chain()
        .focus()
        .setImage({ src, alt: alt.trim() })
        .run();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Image upload failed');
    } finally {
      setUploading(false);
    }
  }

  const off = disabled || uploading;

  return (
    <div className="article-toolbar" role="toolbar" aria-label="Text formatting">
      <div className="flex flex-wrap items-center gap-0.5">
        <select
          aria-label="Text style"
          value={state.block}
          disabled={off}
          className="admin-field-inline min-h-8 min-w-0 px-2 py-1 text-xs"
          onChange={(e) => setBlock(e.target.value as BlockValue)}
        >
          <option value="paragraph">Paragraph</option>
          <option value="h2">Heading 2</option>
          <option value="h3">Heading 3</option>
          <option value="h4">Heading 4</option>
        </select>
        <Divider />
        <ToolButton
          label="Bold"
          active={state.bold}
          disabled={off}
          onClick={() => editor.chain().focus().toggleBold().run()}
        >
          <span className="text-sm font-bold">B</span>
        </ToolButton>
        <ToolButton
          label="Italic"
          active={state.italic}
          disabled={off}
          onClick={() => editor.chain().focus().toggleItalic().run()}
        >
          <span className="text-sm italic">I</span>
        </ToolButton>
        <ToolButton
          label="Underline"
          active={state.underline}
          disabled={off}
          onClick={() => editor.chain().focus().toggleUnderline().run()}
        >
          <span className="text-sm underline">U</span>
        </ToolButton>
        <ToolButton
          label="Strikethrough"
          active={state.strike}
          disabled={off}
          onClick={() => editor.chain().focus().toggleStrike().run()}
        >
          <span className="text-sm line-through">S</span>
        </ToolButton>
        <Divider />
        <ColorPicker
          label="Text color"
          value={state.color}
          palette={TEXT_COLORS}
          disabled={off}
          resetLabel="Reset text color"
          icon={<span className="text-sm leading-none font-bold">A</span>}
          onPick={(color) => editor.chain().focus().setColor(color).run()}
          onReset={() => editor.chain().focus().unsetColor().run()}
        />
        <ColorPicker
          label="Highlight color"
          value={state.highlightColor}
          palette={HIGHLIGHT_COLORS}
          disabled={off}
          resetLabel="Remove highlight"
          icon={
            <Icon>
              <path d="m9 11-6 6v3h9l3-3" />
              <path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4" />
            </Icon>
          }
          onPick={(color) =>
            editor.chain().focus().setHighlight({ color }).run()
          }
          onReset={() => editor.chain().focus().unsetHighlight().run()}
        />
        <Divider />
        <ToolButton
          label="Align left"
          active={state.left}
          disabled={off}
          onClick={() => editor.chain().focus().setTextAlign('left').run()}
        >
          <Icon>
            <path d="M3 6h18M3 12h12M3 18h16" />
          </Icon>
        </ToolButton>
        <ToolButton
          label="Align center"
          active={state.center}
          disabled={off}
          onClick={() => editor.chain().focus().setTextAlign('center').run()}
        >
          <Icon>
            <path d="M3 6h18M6 12h12M4 18h16" />
          </Icon>
        </ToolButton>
        <ToolButton
          label="Align right"
          active={state.right}
          disabled={off}
          onClick={() => editor.chain().focus().setTextAlign('right').run()}
        >
          <Icon>
            <path d="M3 6h18M9 12h12M5 18h16" />
          </Icon>
        </ToolButton>
        <ToolButton
          label="Justify"
          active={state.justify}
          disabled={off}
          onClick={() => editor.chain().focus().setTextAlign('justify').run()}
        >
          <Icon>
            <path d="M3 6h18M3 12h18M3 18h18" />
          </Icon>
        </ToolButton>
        <Divider />
        <ToolButton
          label="Bullet list"
          active={state.bulletList}
          disabled={off}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
        >
          <Icon>
            <path d="M9 6h12M9 12h12M9 18h12" />
            <path d="M4 6h.01M4 12h.01M4 18h.01" />
          </Icon>
        </ToolButton>
        <ToolButton
          label="Numbered list"
          active={state.orderedList}
          disabled={off}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
        >
          <Icon>
            <path d="M10 6h11M10 12h11M10 18h11" />
            <path d="M4 5h1v4M4 9h2M4 14h2l-2 3h2" />
          </Icon>
        </ToolButton>
        <ToolButton
          label="Quote"
          active={state.blockquote}
          disabled={off}
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
        >
          <Icon>
            <path d="M5 7h5v5H7a2 2 0 0 0 2 2M14 7h5v5h-3a2 2 0 0 0 2 2" />
          </Icon>
        </ToolButton>
        <ToolButton
          label="Horizontal rule"
          disabled={off}
          onClick={() => editor.chain().focus().setHorizontalRule().run()}
        >
          <Icon>
            <path d="M3 12h18" />
          </Icon>
        </ToolButton>
        <Divider />
        <ToolButton
          label={state.link ? 'Edit or remove link' : 'Add link'}
          active={state.link}
          disabled={off}
          onClick={onLink}
        >
          <Icon>
            <path d="M10 13a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1.5 1.5" />
            <path d="M14 11a5 5 0 0 0-7.07 0l-3 3a5 5 0 0 0 7.07 7.07l1.5-1.5" />
          </Icon>
        </ToolButton>
        {state.link ? (
          <ToolButton
            label="Remove link"
            disabled={off}
            onClick={() =>
              editor.chain().focus().extendMarkRange('link').unsetLink().run()
            }
          >
            <Icon>
              <path d="M18.84 12.25 20 11a5 5 0 0 0-7.07-7.07l-1.5 1.5M5.16 11.75 4 13a5 5 0 0 0 7.07 7.07l1.5-1.5M3 3l18 18" />
            </Icon>
          </ToolButton>
        ) : null}
        <ToolButton
          label={uploading ? 'Uploading image…' : 'Insert image'}
          disabled={off}
          onClick={() => fileRef.current?.click()}
        >
          <Icon>
            <rect x="3" y="3" width="18" height="18" rx="2" />
            <circle cx="9" cy="9" r="2" />
            <path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21" />
          </Icon>
        </ToolButton>
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void onImageFile(file);
          }}
        />
        <Divider />
        <ToolButton
          label="Undo"
          disabled={off || !state.canUndo}
          onClick={() => editor.chain().focus().undo().run()}
        >
          <Icon>
            <path d="M3 7v6h6" />
            <path d="M21 17a9 9 0 0 0-15-6.7L3 13" />
          </Icon>
        </ToolButton>
        <ToolButton
          label="Redo"
          disabled={off || !state.canRedo}
          onClick={() => editor.chain().focus().redo().run()}
        >
          <Icon>
            <path d="M21 7v6h-6" />
            <path d="M3 17a9 9 0 0 1 15-6.7L21 13" />
          </Icon>
        </ToolButton>
      </div>
      {uploading ? (
        <p className="px-2 pt-1 text-xs text-[var(--admin-muted)]" role="status">
          Uploading image…
        </p>
      ) : null}
      {notice ? (
        <p className="px-2 pt-1 text-xs text-[var(--admin-danger)]" role="alert">
          {notice}
        </p>
      ) : null}
    </div>
  );
}
