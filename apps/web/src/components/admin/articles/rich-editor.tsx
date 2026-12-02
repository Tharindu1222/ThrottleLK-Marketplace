'use client';

import { useEffect } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import { TextStyle } from '@tiptap/extension-text-style';
import { Color } from '@tiptap/extension-color';
import Highlight from '@tiptap/extension-highlight';
import TextAlign from '@tiptap/extension-text-align';
import Image from '@tiptap/extension-image';
import Link from '@tiptap/extension-link';
import { EditorToolbar } from './editor-toolbar';

export function RichEditor({
  initialHtml,
  onChange,
  onUploadImage,
  disabled,
  invalid,
  ariaLabel = 'Article content',
}: {
  /** Only read on mount; the editor owns the content afterwards. */
  initialHtml: string;
  onChange: (html: string) => void;
  onUploadImage: (file: File) => Promise<string>;
  disabled?: boolean;
  invalid?: boolean;
  ariaLabel?: string;
}) {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        // Only h2–h4 are allowed by the API sanitizer; h1 is the page title.
        heading: { levels: [2, 3, 4] },
        // Not in the sanitizer allowlist.
        code: false,
        codeBlock: false,
        // Registered explicitly below with our options.
        underline: false,
        link: false,
      }),
      Underline,
      TextStyle,
      Color,
      Highlight.configure({ multicolor: true }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Image.configure({ inline: false, allowBase64: false }),
      Link.configure({
        openOnClick: false,
        autolink: false,
        protocols: ['mailto'],
        HTMLAttributes: { rel: 'noopener noreferrer nofollow', target: '_blank' },
      }),
    ],
    content: initialHtml,
    editorProps: {
      attributes: {
        class: 'article-content article-editor-surface',
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': ariaLabel,
      },
    },
    onUpdate: ({ editor: e }) => onChange(e.getHTML()),
  });

  useEffect(() => {
    editor?.setEditable(!disabled);
  }, [editor, disabled]);

  return (
    <div
      className={`article-editor ${invalid ? 'is-invalid' : ''}`}
      aria-busy={!editor}
    >
      {editor ? (
        <>
          <EditorToolbar
            editor={editor}
            onUploadImage={onUploadImage}
            disabled={disabled}
          />
          <EditorContent editor={editor} />
        </>
      ) : (
        <div
          className="article-editor-loading text-sm text-[var(--admin-muted)]"
          role="status"
        >
          Loading editor…
        </div>
      )}
    </div>
  );
}
