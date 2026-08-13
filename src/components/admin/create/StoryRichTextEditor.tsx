'use client';

import { useRef } from 'react';
import {
  RichBubbleEditor,
  type RichBubbleEditorHandle,
} from '@/components/ui/RichBubbleEditor/RichBubbleEditor';
import styles from './written-story.module.css';

type StoryRichTextEditorProps = {
  id?: string;
  value: string;
  onChange: (html: string) => void;
  required?: boolean;
  invalid?: boolean;
  describedBy?: string;
  ariaLabel?: string;
  placeholderVariant?: 'story' | 'plain';
  placeholder?: string;
  maxLength?: number;
  maxImages?: number;
  uploadImage?: (file: File) => Promise<string>;
};

export function StoryRichTextEditor({
  id,
  value,
  onChange,
  invalid,
  describedBy,
  placeholder = 'Write your story…',
  maxLength,
  maxImages,
  uploadImage,
}: StoryRichTextEditorProps) {
  const editorRef = useRef<RichBubbleEditorHandle>(null);

  return (
    <div className={styles.editorWithToggleRow}>
      <button
        type="button"
        data-rich-editor-toggle="true"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => editorRef.current?.toggleToolbar()}
        title="Toggle formatting toolbar"
        className={styles.toggleBtn}
        aria-label="Toggle formatting toolbar"
      >
        +
      </button>
      <div style={{ flex: 1, minWidth: 0, width: '100%' }}>
        <RichBubbleEditor
          ref={editorRef}
          id={id}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          maxLength={maxLength}
          maxImages={maxImages}
          uploadImage={uploadImage}
          invalid={invalid}
          describedBy={describedBy}
        />
      </div>
    </div>
  );
}
