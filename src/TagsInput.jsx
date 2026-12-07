import React, { useState } from 'react';

// Поле «Теги через запятую». Показывает текст ровно как набран (запятые и пробелы не пропадают),
// а наружу отдаёт уже разобранный список тегов без «#» и пустых.
const toTags = (text) => text.split(',').map((s) => s.trim().replace(/^#/, '')).filter(Boolean);

export default function TagsInput({ tags, onChange }) {
  const [text, setText] = useState(() => (tags || []).join(', '));
  return (
    <input
      className="adm-in"
      value={text}
      placeholder="су-вид, говядина"
      onChange={(e) => { setText(e.target.value); onChange(toTags(e.target.value)); }}
    />
  );
}
