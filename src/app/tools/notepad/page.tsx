"use client";

import React, { useState, useEffect, useRef, useMemo } from 'react';
import Link from 'next/link';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import {
  ChevronLeft,
  Plus,
  Trash2,
  Download,
  Copy,
  Check,
  FileCode,
  FileText,
  Pin,
  Lock,
  Unlock,
  Printer,
  Search,
  Eraser,
  SortAsc,
  Sun,
  Moon,
  Upload,
  PanelLeftClose,
  PanelLeftOpen,
  Eye,
  Columns,
  PenLine,
  WrapText,
  Replace,
  CopyPlus,
  CheckCircle2,
  X,
  Cloud,
  LogOut,
  User,
  Undo2,
  Redo2,
  Clock,
  ListChecks,
  ListOrdered,
  List,
  Save,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Grid3X3,
  Ruler,
  FileSpreadsheet,
} from 'lucide-react';

interface Note {
  id: string;
  title: string;
  content: string;
  htmlContent?: string;
  updatedAt: string;
  isPinned?: boolean;
  isLocked?: boolean;
  pinCode?: string;
}

type ViewMode = 'write' | 'split' | 'preview';
type FontStyle = 'sans' | 'mono' | 'serif';
type MarginPreset = 'narrow' | 'normal' | 'wide';
type PageLayout = 'page' | 'full';

const STORAGE_KEY = 'portfolio_notepad_notes';

function renderSimpleMarkdown(md: string): string {
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const lines = md.split('\n');
  const out: string[] = [];
  let inCode = false;
  for (const raw of lines) {
    if (raw.trim().startsWith('```')) {
      if (!inCode) {
        inCode = true;
        out.push('<pre class="p-3 rounded-lg bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto my-2"><code>');
      } else {
        inCode = false;
        out.push('</code></pre>');
      }
      continue;
    }
    if (inCode) {
      out.push(esc(raw) + '\n');
      continue;
    }
    const line = esc(raw)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/`([^`]+)`/g, '<code class="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 font-mono text-[0.9em]">$1</code>');

    if (line.startsWith('### ')) out.push(`<h3 class="text-base font-bold mt-4 mb-1.5">${line.slice(4)}</h3>`);
    else if (line.startsWith('## ')) out.push(`<h2 class="text-lg font-bold mt-5 mb-2">${line.slice(3)}</h2>`);
    else if (line.startsWith('# ')) out.push(`<h1 class="text-2xl font-extrabold mt-4 mb-2.5">${line.slice(2)}</h1>`);
    else if (line.startsWith('- [ ] ')) out.push(`<div class="flex items-center gap-2 my-1"><input type="checkbox" disabled class="rounded" /><span>${line.slice(6)}</span></div>`);
    else if (line.startsWith('- [x] ') || line.startsWith('- [X] ')) out.push(`<div class="flex items-center gap-2 my-1"><input type="checkbox" checked disabled class="rounded" /><span class="line-through opacity-70">${line.slice(6)}</span></div>`);
    else if (line.startsWith('- ') || line.startsWith('* ')) out.push(`<li class="ml-5 list-disc my-0.5">${line.slice(2)}</li>`);
    else if (line.startsWith('> ')) out.push(`<blockquote class="border-l-4 border-blue-500 pl-3 italic opacity-85 my-2">${line.slice(2)}</blockquote>`);
    else if (line.trim() === '---') out.push('<hr class="my-4 border-slate-200 dark:border-slate-700" />');
    else if (line.trim() === '') out.push('<div class="h-3"></div>');
    else out.push(`<p class="my-1 leading-relaxed">${line}</p>`);
  }
  if (inCode) out.push('</code></pre>');
  return out.join('');
}

function textToInitialHtml(text: string): string {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return text
    .split('\n')
    .map((line) => (line.trim() === '' ? '<div><br></div>' : `<div>${esc(line)}</div>`))
    .join('');
}

export default function NotepadPage() {
  const [notes, setNotes] = useState<Note[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch {}
    }
    const defaultText =
      'Welcome to your Offline Notepad & Word/Code Workspace!\n\n- Switch between Notepad (MS Word-style formatting, ruler, gridlines, margins, alignments) and Notepad++ (line numbers, regex, JSON, Markdown).\n- Save locally on your PC, export to .DOC, .PDF, .TXT, .MD, .HTML, or sign in for Cloud Save.';
    return [
      {
        id: 'default-note',
        title: 'Quick Scratchpad',
        content: defaultText,
        htmlContent: textToInitialHtml(defaultText),
        updatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        isPinned: true,
      },
    ];
  });

  const [activeNoteId, setActiveNoteId] = useState<string>(() => notes[0]?.id || '');
  const [title, setTitle] = useState<string>(() => notes[0]?.title || 'Untitled Note');
  const [content, setContent] = useState<string>(() => notes[0]?.content || '');
  const [htmlContent, setHtmlContent] = useState<string>(
    () => notes[0]?.htmlContent || textToInitialHtml(notes[0]?.content || '')
  );
  const [isPinned, setIsPinned] = useState<boolean>(() => !!notes[0]?.isPinned);
  const [isLocked, setIsLocked] = useState<boolean>(() => !!notes[0]?.isLocked);
  const [unlockedNoteIds, setUnlockedNoteIds] = useState<Record<string, boolean>>({});
  const [unlockInput, setUnlockInput] = useState('');

  // Modes: 'word' = Notepad (MS Word style), 'npp' = Notepad++
  const [editorFlavor, setEditorFlavor] = useState<'word' | 'npp'>('word');
  const [viewMode, setViewMode] = useState<ViewMode>('write');
  const [fontStyle, setFontStyle] = useState<FontStyle>('sans');
  const [fontSize, setFontSize] = useState<number>(15);
  const [lineSpacing, setLineSpacing] = useState<number>(1.6);
  const [wordWrap, setWordWrap] = useState<boolean>(true);
  const [showLineNumbers, setShowLineNumbers] = useState<boolean>(true);
  const [useRegex, setUseRegex] = useState<boolean>(false);

  // MS Word Layout & View options
  const [showRuler, setShowRuler] = useState<boolean>(true);
  const [showGridlines, setShowGridlines] = useState<boolean>(false);
  const [marginPreset, setMarginPreset] = useState<MarginPreset>('normal');
  const [pageLayout, setPageLayout] = useState<PageLayout>('page');
  const [textColor, setTextColor] = useState<string>('#0F172A');

  const [railCollapsed, setRailCollapsed] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [findOpen, setFindOpen] = useState<boolean>(false);
  const [findText, setFindText] = useState<string>('');
  const [replaceText, setReplaceText] = useState<string>('');

  const [copied, setCopied] = useState<boolean>(false);
  const [savedStatus, setSavedStatus] = useState<string>('Saved locally');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [isDark, setIsDark] = useState<boolean>(false);

  const [undoStack, setUndoStack] = useState<string[]>([]);
  const [redoStack, setRedoStack] = useState<string[]>([]);

  // Optional Visitor Cloud Sync & Login
  const [visitor, setVisitor] = useState<{ username: string; id: string } | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authUsername, setAuthUsername] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [cloudSyncing, setCloudSyncing] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);
  const wordEditorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setIsDark(document.documentElement.classList.contains('dark'));
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/visitor/auth/me');
        if (!res.ok) return;
        const data = await res.json();
        if (active && data?.authenticated && data?.visitor) {
          setVisitor(data.visitor);
        }
      } catch {}
    })();
    return () => {
      active = false;
    };
  }, []);

  // Sync contentEditable innerHTML when switching notes or switching into Notepad mode
  useEffect(() => {
    if (editorFlavor === 'word' && wordEditorRef.current) {
      if (wordEditorRef.current.innerHTML !== htmlContent) {
        wordEditorRef.current.innerHTML = htmlContent;
      }
    }
  }, [activeNoteId, editorFlavor]);

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle('dark', next);
    try {
      localStorage.setItem('theme', next ? 'dark' : 'light');
    } catch {}
  };

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2600);
  };

  const persistNotes = (nextNotes: Note[]) => {
    setNotes(nextNotes);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextNotes));
      setSavedStatus('Saved on local PC');
    } catch {
      setSavedStatus('Storage full');
    }
  };

  const saveCurrentNote = (
    nextTitle = title,
    nextContent = content,
    nextPinned = isPinned,
    nextLocked = isLocked,
    nextPinCode?: string,
    nextHtml = htmlContent
  ) => {
    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const updated = notes.map((n) =>
      n.id === activeNoteId
        ? {
            ...n,
            title: nextTitle,
            content: nextContent,
            htmlContent: nextHtml,
            isPinned: nextPinned,
            isLocked: nextLocked,
            pinCode: nextPinCode !== undefined ? nextPinCode : n.pinCode,
            updatedAt: now,
          }
        : n
    );
    persistNotes(updated);
  };

  const selectNote = (note: Note) => {
    const html = note.htmlContent || textToInitialHtml(note.content || '');
    setActiveNoteId(note.id);
    setTitle(note.title);
    setContent(note.content);
    setHtmlContent(html);
    setIsPinned(!!note.isPinned);
    setIsLocked(!!note.isLocked);
    setUnlockInput('');
  };

  const handleNewNote = () => {
    const newNote: Note = {
      id: `note-${Date.now()}`,
      title: `Untitled Document ${notes.length + 1}`,
      content: '',
      htmlContent: '<div><br></div>',
      updatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    const next = [newNote, ...notes];
    persistNotes(next);
    selectNote(newNote);
    showToast('Created new local document');
  };

  const handleDuplicateNote = () => {
    const copy: Note = {
      id: `note-${Date.now()}`,
      title: `${title.replace(/\.(txt|md)$/i, '')} (Copy)`,
      content,
      htmlContent,
      updatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    const next = [copy, ...notes];
    persistNotes(next);
    selectNote(copy);
    showToast('Duplicated note');
  };

  const handleDeleteNote = (id: string) => {
    if (notes.length <= 1) {
      setTitle('Untitled Document');
      setContent('');
      setHtmlContent('<div><br></div>');
      if (wordEditorRef.current) wordEditorRef.current.innerHTML = '<div><br></div>';
      saveCurrentNote('Untitled Document', '', false, false, '', '<div><br></div>');
      showToast('Cleared note');
      return;
    }
    const next = notes.filter((n) => n.id !== id);
    persistNotes(next);
    if (activeNoteId === id && next[0]) selectNote(next[0]);
    showToast('Deleted note');
  };

  const handleToggleLock = () => {
    if (isLocked) {
      setIsLocked(false);
      saveCurrentNote(title, content, isPinned, false, '');
      showToast('Note unlocked');
    } else {
      const pin = window.prompt('Set a 4-digit local PIN to lock this note:');
      if (!pin || !pin.trim()) return;
      setIsLocked(true);
      setUnlockedNoteIds((prev) => ({ ...prev, [activeNoteId]: true }));
      saveCurrentNote(title, content, isPinned, true, pin.trim());
      showToast('Note locked locally');
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const imported: Note = {
      id: `note-${Date.now()}`,
      title: file.name,
      content: text,
      htmlContent: textToInitialHtml(text),
      updatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    const next = [imported, ...notes];
    persistNotes(next);
    selectNote(imported);
    showToast(`Opened ${file.name}`);
    e.target.value = '';
  };

  const handleDownload = (ext: 'txt' | 'md' | 'html' | 'doc') => {
    const base = title.replace(/\.(txt|md|html|doc|docx|pdf)$/i, '') || 'note';
    const escHtml = (s: string) =>
      s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const richBody = editorFlavor === 'word' ? htmlContent : renderSimpleMarkdown(content);
    const body =
      ext === 'html'
        ? `<!doctype html><html><head><meta charset="utf-8"><title>${escHtml(base)}</title><style>body{font-family:system-ui,sans-serif;max-width:760px;margin:40px auto;padding:0 20px;line-height:1.6;color:#0f172a}</style></head><body>${richBody}</body></html>`
        : ext === 'doc'
          ? `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>${escHtml(base)}</title><style>body{font-family:Calibri,Arial,sans-serif;font-size:11pt;line-height:1.5;color:#111827}h1{font-size:18pt;margin-bottom:12pt}</style></head><body><h1>${escHtml(base)}</h1>${richBody}</body></html>`
          : content;
    const mime =
      ext === 'doc' ? 'application/msword' : ext === 'html' ? 'text/html' : 'text/plain';
    const blob = new Blob([body], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${base}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Downloaded ${base}.${ext}`);
  };

  const handleExportPdf = async () => {
    try {
      const base = title.replace(/\.(txt|md|html|doc|docx|pdf)$/i, '') || 'note';
      const pdfDoc = await PDFDocument.create();
      const font = await pdfDoc.embedFont(
        editorFlavor === 'npp' ? StandardFonts.Courier : StandardFonts.Helvetica
      );
      const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

      const pageW = 595;
      const pageH = 842;
      const margin = marginPreset === 'narrow' ? 32 : marginPreset === 'wide' ? 68 : 48;
      const maxWidth = pageW - margin * 2;
      const fontSizePt = 10.5;
      const lineHeightPt = Math.round(fontSizePt * lineSpacing);

      let page = pdfDoc.addPage([pageW, pageH]);
      let y = pageH - margin;

      page.drawText(base.slice(0, 80), {
        x: margin,
        y,
        size: 16,
        font: boldFont,
        color: rgb(0.06, 0.09, 0.16),
      });
      y -= 26;

      const rawLines = content.split('\n');
      const wrappedLines: string[] = [];
      for (const raw of rawLines) {
        if (!raw) {
          wrappedLines.push('');
          continue;
        }
        const words = raw.split(' ');
        let current = '';
        for (const w of words) {
          const test = current ? `${current} ${w}` : w;
          if (font.widthOfTextAtSize(test, fontSizePt) > maxWidth) {
            if (current) wrappedLines.push(current);
            current = w;
          } else {
            current = test;
          }
        }
        if (current) wrappedLines.push(current);
      }

      for (const line of wrappedLines) {
        if (y < margin + 16) {
          page = pdfDoc.addPage([pageW, pageH]);
          y = pageH - margin;
        }
        if (line) {
          page.drawText(line, {
            x: margin,
            y,
            size: fontSizePt,
            font,
            color: rgb(0.12, 0.16, 0.23),
          });
        }
        y -= lineHeightPt;
      }

      const bytes = await pdfDoc.save();
      const blob = new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${base}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      showToast(`Exported ${base}.pdf`);
    } catch {
      showToast('Could not export PDF');
    }
  };

  const updateContentWithHistory = (nextVal: string, nextHtml?: string) => {
    setUndoStack((prev) => [...prev.slice(-29), content]);
    setRedoStack([]);
    const html = nextHtml ?? textToInitialHtml(nextVal);
    setContent(nextVal);
    setHtmlContent(html);
    if (editorFlavor === 'word' && wordEditorRef.current && nextHtml === undefined) {
      wordEditorRef.current.innerHTML = html;
    }
    saveCurrentNote(title, nextVal, isPinned, isLocked, undefined, html);
  };

  const handleUndo = () => {
    if (editorFlavor === 'word') {
      document.execCommand('undo');
      return;
    }
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setRedoStack((r) => [...r, content]);
    setUndoStack((u) => u.slice(0, -1));
    setContent(prev);
    saveCurrentNote(title, prev);
  };

  const handleRedo = () => {
    if (editorFlavor === 'word') {
      document.execCommand('redo');
      return;
    }
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setUndoStack((u) => [...u, content]);
    setRedoStack((r) => r.slice(0, -1));
    setContent(next);
    saveCurrentNote(title, next);
  };

  const execWordCmd = (cmd: string, value?: string) => {
    if (editorFlavor !== 'word') return;
    wordEditorRef.current?.focus();
    document.execCommand(cmd, false, value);
    if (wordEditorRef.current) {
      const nextHtml = wordEditorRef.current.innerHTML;
      const nextText = wordEditorRef.current.innerText;
      setHtmlContent(nextHtml);
      setContent(nextText);
      saveCurrentNote(title, nextText, isPinned, isLocked, undefined, nextHtml);
    }
  };

  const handleExplicitLocalSave = () => {
    saveCurrentNote(title, content, isPinned, isLocked, undefined, htmlContent);
    showToast('Saved locally on this PC');
  };

  const handleCloudSync = async () => {
    if (!visitor) {
      setAuthModalOpen(true);
      return;
    }
    setCloudSyncing(true);
    try {
      const res = await fetch('/api/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(notes),
      });
      if (!res.ok) throw new Error('Sync failed');
      setSavedStatus('Synced to Cloud');
      showToast(`Synced ${notes.length} note(s) to Cloud`);
    } catch {
      showToast('Cloud sync unavailable — saved locally');
    } finally {
      setCloudSyncing(false);
    }
  };

  const handleLoadFromCloud = async () => {
    if (!visitor) {
      setAuthModalOpen(true);
      return;
    }
    setCloudSyncing(true);
    try {
      const res = await fetch('/api/notes');
      if (!res.ok) throw new Error('Load failed');
      const dbNotes = await res.json();
      if (Array.isArray(dbNotes) && dbNotes.length > 0) {
        persistNotes(dbNotes);
        selectNote(dbNotes[0]);
        setSavedStatus('Loaded from Cloud');
        showToast(`Loaded ${dbNotes.length} note(s) from Cloud`);
      } else {
        showToast('No cloud notes found yet — click Cloud Save to upload');
      }
    } catch {
      showToast('Could not load cloud notes');
    } finally {
      setCloudSyncing(false);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      const endpoint = authMode === 'login' ? '/api/visitor/auth/login' : '/api/visitor/auth/register';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: authUsername, password: authPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Authentication failed');
        return;
      }
      const meRes = await fetch('/api/visitor/auth/me');
      if (meRes.ok) {
        const me = await meRes.json();
        if (me?.visitor) setVisitor(me.visitor);
      }
      setAuthModalOpen(false);
      setAuthUsername('');
      setAuthPassword('');
      window.dispatchEvent(new Event('visitor-auth-changed'));
      showToast(authMode === 'login' ? 'Signed in — Cloud Save ready!' : 'Account created — Cloud Save ready!');
    } catch {
      setAuthError('Network error — please try again');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/visitor/auth/logout', { method: 'POST' });
    } catch {}
    setVisitor(null);
    window.dispatchEvent(new Event('visitor-auth-changed'));
    showToast('Signed out (Local Save still active)');
  };

  const transformContent = (fn: (s: string) => string, label: string) => {
    const next = fn(content);
    updateContentWithHistory(next);
    showToast(label);
  };

  const activeNote = notes.find((n) => n.id === activeNoteId);
  const needsUnlock = isLocked && !unlockedNoteIds[activeNoteId];

  const stats = useMemo(() => {
    const trimmed = content.trim();
    const words = trimmed ? trimmed.split(/\s+/).filter(Boolean).length : 0;
    const chars = content.length;
    const charsNoSpaces = content.replace(/\s+/g, '').length;
    const lines = content ? content.split('\n').length : 1;
    const sentences = trimmed ? content.split(/[.!?]+/).filter((s) => s.trim().length > 0).length : 0;
    const paragraphs = trimmed ? content.split(/\n\s*\n/).filter((p) => p.trim().length > 0).length : 0;
    const mins = words === 0 ? 0 : Math.max(1, Math.ceil(words / 200));
    const speakMins = words === 0 ? 0 : Math.max(1, Math.ceil(words / 130));
    return { words, chars, charsNoSpaces, lines, sentences, paragraphs, mins, speakMins };
  }, [content]);

  const sortedFilteredNotes = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return [...notes]
      .filter((n) => n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q))
      .sort((a, b) => Number(!!b.isPinned) - Number(!!a.isPinned));
  }, [notes, searchQuery]);

  const fontClass =
    fontStyle === 'mono' ? 'font-mono' : fontStyle === 'serif' ? 'font-serif' : 'font-sans';

  const marginPadding = marginPreset === 'narrow' ? '20px' : marginPreset === 'wide' ? '72px' : '44px';

  return (
    <div className="fixed inset-0 z-[90] w-full h-[100dvh] overflow-hidden flex flex-col bg-[#F3F5F8] dark:bg-[#0B0F17] text-[#0F172A] dark:text-slate-100 transition-colors">
      <input
        ref={fileInputRef}
        type="file"
        accept=".txt,.md,.json,.csv,.log,text/*"
        className="hidden"
        onChange={handleImportFile}
      />

      {/* TOP BAR */}
      <header className="h-[52px] shrink-0 bg-white dark:bg-[#111827] border-b border-[#E5E7EB] dark:border-slate-800 px-3 sm:px-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            href="/tools"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F8FAFC] dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 hover:bg-[#EFF6FF] dark:hover:bg-slate-700 text-[12px] font-semibold shrink-0"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Back to Tools</span>
            <span className="sm:hidden">Tools</span>
          </Link>

          <div className="min-w-0">
            <input
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                saveCurrentNote(e.target.value, content);
              }}
              className="text-[14px] font-semibold bg-transparent outline-none border-b border-transparent focus:border-[#2563EB] truncate w-40 sm:w-56"
            />
            <div className="text-[11px] text-[#94A3B8] truncate">{savedStatus} • 100% Offline</div>
          </div>
        </div>

        {/* Center Mode Switcher: Notepad (MS Word) vs Notepad++ */}
        <div className="hidden md:flex items-center gap-2">
          <div className="flex items-center gap-0.5 bg-[#F8FAFC] dark:bg-slate-800/80 p-1 rounded-xl border border-[#E5E7EB] dark:border-slate-700">
            <button
              type="button"
              onClick={() => {
                setEditorFlavor('word');
                setViewMode('write');
                setWordWrap(true);
              }}
              className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                editorFlavor === 'word'
                  ? 'bg-[#EFF6FF] dark:bg-blue-600/20 text-[#2563EB] dark:text-blue-400 shadow-2xs'
                  : 'text-[#475569] dark:text-slate-400'
              }`}
            >
              Notepad
            </button>
            <button
              type="button"
              onClick={() => {
                setEditorFlavor('npp');
                setWordWrap(false);
              }}
              className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                editorFlavor === 'npp'
                  ? 'bg-[#EFF6FF] dark:bg-blue-600/20 text-[#2563EB] dark:text-blue-400 shadow-2xs'
                  : 'text-[#475569] dark:text-slate-400'
              }`}
            >
              Notepad++
            </button>
          </div>

          {editorFlavor === 'npp' && (
            <div className="flex items-center gap-1 bg-[#F8FAFC] dark:bg-slate-800/80 p-1 rounded-xl border border-[#E5E7EB] dark:border-slate-700">
              {(
                [
                  { id: 'write', label: 'Code', icon: PenLine },
                  { id: 'split', label: 'Split', icon: Columns },
                  { id: 'preview', label: 'Markdown', icon: Eye },
                ] as const
              ).map((m) => {
                const Icon = m.icon;
                const active = viewMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setViewMode(m.id)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                      active
                        ? 'bg-white dark:bg-slate-700 text-[#2563EB] dark:text-blue-400 shadow-2xs'
                        : 'text-[#475569] dark:text-slate-300'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {m.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="p-2 rounded-lg bg-[#F8FAFC] dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 hover:bg-white dark:hover:bg-slate-700 cursor-pointer"
          >
            {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
          </button>

          <button
            type="button"
            onClick={handleExplicitLocalSave}
            title="Save note locally on this PC"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 text-xs font-semibold cursor-pointer"
          >
            <Save className="w-3.5 h-3.5 text-emerald-500" />
            <span className="hidden lg:inline">Save Local</span>
          </button>

          {visitor ? (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleCloudSync}
                disabled={cloudSyncing}
                title={`Sync all notes to Cloud (${visitor.username})`}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#EFF6FF] dark:bg-blue-600/20 border border-[#2563EB]/30 text-[#2563EB] dark:text-blue-400 text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                <Cloud className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">{cloudSyncing ? 'Syncing...' : 'Cloud Save'}</span>
              </button>
              <button
                type="button"
                onClick={handleLoadFromCloud}
                disabled={cloudSyncing}
                title="Load notes from Cloud"
                className="hidden sm:inline-flex items-center px-2 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 text-xs font-semibold cursor-pointer"
              >
                Pull
              </button>
              <button
                type="button"
                onClick={handleLogout}
                title={`Signed in as ${visitor.username} (Click to sign out)`}
                className="p-1.5 rounded-lg bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 text-slate-500 hover:text-rose-500 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              title="Sign in to save notes in the Cloud"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F8FAFC] dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 hover:border-[#2563EB] text-xs font-semibold cursor-pointer"
            >
              <User className="w-3.5 h-3.5 text-[#2563EB]" />
              <span className="hidden sm:inline">Cloud Login</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 text-xs font-semibold cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Open</span>
          </button>

          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer shadow-sm"
          >
            <Download className="w-3.5 h-3.5" /> .PDF
          </button>
        </div>
      </header>

      {/* SUB-TOOLBAR 1: CORE + MS WORD FORMATTING / NOTEPAD++ TOOLS */}
      <div className="min-h-[44px] shrink-0 bg-[#F8FAFC] dark:bg-[#0F1623] border-b border-[#E5E7EB] dark:border-slate-800 px-3 sm:px-4 py-1 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-1 shrink-0">
          <button type="button" onClick={handleUndo} title="Undo" className="p-1.5 rounded-lg bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 cursor-pointer">
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={handleRedo} title="Redo" className="p-1.5 rounded-lg bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 cursor-pointer">
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          <div className="w-px h-5 bg-[#E5E7EB] dark:bg-slate-700 mx-0.5" />

          <button
            type="button"
            onClick={() => {
              const nextPin = !isPinned;
              setIsPinned(nextPin);
              saveCurrentNote(title, content, nextPin);
            }}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium border cursor-pointer ${
              isPinned
                ? 'bg-amber-50 dark:bg-amber-500/20 border-amber-300 dark:border-amber-500/40 text-amber-700 dark:text-amber-300'
                : 'bg-white dark:bg-slate-800 border-[#CBD5E1] dark:border-slate-700'
            }`}
          >
            <Pin className="w-3.5 h-3.5" /> {isPinned ? 'Pinned' : 'Pin'}
          </button>

          <button
            type="button"
            onClick={handleToggleLock}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium border cursor-pointer ${
              isLocked
                ? 'bg-rose-50 dark:bg-rose-500/20 border-rose-300 dark:border-rose-500/40 text-rose-700 dark:text-rose-300'
                : 'bg-white dark:bg-slate-800 border-[#CBD5E1] dark:border-slate-700'
            }`}
          >
            {isLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
            {isLocked ? 'Locked' : 'Lock'}
          </button>

          <div className="w-px h-5 bg-[#E5E7EB] dark:bg-slate-700 mx-0.5" />

          <select
            value={fontStyle}
            onChange={(e) => setFontStyle(e.target.value as FontStyle)}
            className="h-7 px-2 rounded-lg bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 text-xs font-medium outline-none"
          >
            <option value="sans">Sans</option>
            <option value="serif">Serif</option>
            <option value="mono">Monospace</option>
          </select>

          <select
            value={fontSize}
            onChange={(e) => setFontSize(Number(e.target.value))}
            className="h-7 px-1.5 rounded-lg bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 text-xs font-medium outline-none"
          >
            {[12, 13, 14, 15, 16, 18, 20, 24].map((sz) => (
              <option key={sz} value={sz}>{sz}px</option>
            ))}
          </select>

          {/* MS Word Rich Text & Page Layout Controls */}
          {editorFlavor === 'word' && (
            <>
              <select
                onChange={(e) => {
                  if (e.target.value) execWordCmd('formatBlock', e.target.value);
                  e.target.value = '';
                }}
                defaultValue=""
                className="h-7 px-2 rounded-lg bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 text-xs font-medium outline-none"
              >
                <option value="" disabled>Format</option>
                <option value="P">Normal</option>
                <option value="H1">Heading 1</option>
                <option value="H2">Heading 2</option>
                <option value="H3">Heading 3</option>
              </select>

              <button type="button" onClick={() => execWordCmd('bold')} title="Bold (Ctrl+B)" className="p-1.5 rounded-lg bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 cursor-pointer"><Bold className="w-3.5 h-3.5" /></button>
              <button type="button" onClick={() => execWordCmd('italic')} title="Italic (Ctrl+I)" className="p-1.5 rounded-lg bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 cursor-pointer"><Italic className="w-3.5 h-3.5" /></button>
              <button type="button" onClick={() => execWordCmd('underline')} title="Underline (Ctrl+U)" className="p-1.5 rounded-lg bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 cursor-pointer"><Underline className="w-3.5 h-3.5" /></button>
              <button type="button" onClick={() => execWordCmd('strikeThrough')} title="Strikethrough" className="p-1.5 rounded-lg bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 cursor-pointer"><Strikethrough className="w-3.5 h-3.5" /></button>

              <input
                type="color"
                value={textColor}
                onChange={(e) => {
                  setTextColor(e.target.value);
                  execWordCmd('foreColor', e.target.value);
                }}
                title="Text Color"
                className="w-7 h-7 rounded cursor-pointer border border-[#CBD5E1] dark:border-slate-700 bg-white p-0.5"
              />

              <div className="w-px h-5 bg-[#E5E7EB] dark:bg-slate-700 mx-0.5" />

              <button type="button" onClick={() => execWordCmd('justifyLeft')} title="Align Left" className="p-1.5 rounded-lg bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 cursor-pointer"><AlignLeft className="w-3.5 h-3.5" /></button>
              <button type="button" onClick={() => execWordCmd('justifyCenter')} title="Align Center" className="p-1.5 rounded-lg bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 cursor-pointer"><AlignCenter className="w-3.5 h-3.5" /></button>
              <button type="button" onClick={() => execWordCmd('justifyRight')} title="Align Right" className="p-1.5 rounded-lg bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 cursor-pointer"><AlignRight className="w-3.5 h-3.5" /></button>
              <button type="button" onClick={() => execWordCmd('justifyFull')} title="Justify" className="p-1.5 rounded-lg bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 cursor-pointer"><AlignJustify className="w-3.5 h-3.5" /></button>

              <button type="button" onClick={() => execWordCmd('insertUnorderedList')} title="Bullet List" className="p-1.5 rounded-lg bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 cursor-pointer"><List className="w-3.5 h-3.5" /></button>
              <button type="button" onClick={() => execWordCmd('insertOrderedList')} title="Numbered List" className="p-1.5 rounded-lg bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 cursor-pointer"><ListOrdered className="w-3.5 h-3.5" /></button>

              <div className="w-px h-5 bg-[#E5E7EB] dark:bg-slate-700 mx-0.5" />

              <select
                value={marginPreset}
                onChange={(e) => setMarginPreset(e.target.value as MarginPreset)}
                title="Page Margins"
                className="h-7 px-1.5 rounded-lg bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 text-xs font-medium outline-none"
              >
                <option value="narrow">Margins: Narrow</option>
                <option value="normal">Margins: Normal</option>
                <option value="wide">Margins: Wide</option>
              </select>

              <select
                value={lineSpacing}
                onChange={(e) => setLineSpacing(Number(e.target.value))}
                title="Line Spacing"
                className="h-7 px-1.5 rounded-lg bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 text-xs font-medium outline-none"
              >
                <option value={1.25}>1.25x</option>
                <option value={1.6}>1.6x</option>
                <option value={2.0}>2.0x</option>
              </select>

              <button
                type="button"
                onClick={() => setPageLayout((l) => (l === 'page' ? 'full' : 'page'))}
                title="Toggle Page Layout vs Full Width"
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium border cursor-pointer ${
                  pageLayout === 'page'
                    ? 'bg-[#EFF6FF] dark:bg-blue-600/20 border-[#2563EB]/30 text-[#2563EB] dark:text-blue-400'
                    : 'bg-white dark:bg-slate-800 border-[#CBD5E1] dark:border-slate-700'
                }`}
              >
                <FileSpreadsheet className="w-3.5 h-3.5" /> {pageLayout === 'page' ? 'A4 Page' : 'Full'}
              </button>

              <button
                type="button"
                onClick={() => setShowRuler((v) => !v)}
                title="Toggle Ruler"
                className={`p-1.5 rounded-lg border cursor-pointer ${
                  showRuler
                    ? 'bg-[#EFF6FF] dark:bg-blue-600/20 border-[#2563EB]/30 text-[#2563EB] dark:text-blue-400'
                    : 'bg-white dark:bg-slate-800 border-[#CBD5E1] dark:border-slate-700'
                }`}
              >
                <Ruler className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setShowGridlines((v) => !v)}
                title="Toggle Gridlines"
                className={`p-1.5 rounded-lg border cursor-pointer ${
                  showGridlines
                    ? 'bg-[#EFF6FF] dark:bg-blue-600/20 border-[#2563EB]/30 text-[#2563EB] dark:text-blue-400'
                    : 'bg-white dark:bg-slate-800 border-[#CBD5E1] dark:border-slate-700'
                }`}
              >
                <Grid3X3 className="w-3.5 h-3.5" />
              </button>
            </>
          )}

          {/* Notepad++ Power Controls */}
          {editorFlavor === 'npp' && (
            <>
              <button
                type="button"
                onClick={() => setWordWrap((w) => !w)}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium border cursor-pointer ${
                  wordWrap
                    ? 'bg-[#EFF6FF] dark:bg-blue-600/20 border-[#2563EB]/30 text-[#2563EB] dark:text-blue-400'
                    : 'bg-white dark:bg-slate-800 border-[#CBD5E1] dark:border-slate-700'
                }`}
              >
                <WrapText className="w-3.5 h-3.5" /> Wrap
              </button>
              <button
                type="button"
                onClick={() => setShowLineNumbers((v) => !v)}
                className={`px-2 py-1 rounded-lg text-xs font-medium border cursor-pointer ${
                  showLineNumbers
                    ? 'bg-[#EFF6FF] dark:bg-blue-600/20 border-[#2563EB]/30 text-[#2563EB] dark:text-blue-400'
                    : 'bg-white dark:bg-slate-800 border-[#CBD5E1] dark:border-slate-700'
                }`}
              >
                # Lines
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    updateContentWithHistory(JSON.stringify(JSON.parse(content), null, 2));
                    showToast('Formatted JSON');
                  } catch {
                    showToast('Content is not valid JSON');
                  }
                }}
                className="px-2 py-1 rounded-lg bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 text-xs font-medium cursor-pointer"
              >
                {'{ } JSON'}
              </button>
            </>
          )}

          <div className="w-px h-5 bg-[#E5E7EB] dark:bg-slate-700 mx-0.5" />

          {/* Shared Text Transforms (Kept in BOTH Notepad & Notepad++) */}
          <button
            type="button"
            onClick={() => setFindOpen((v) => !v)}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium border cursor-pointer ${
              findOpen
                ? 'bg-[#EFF6FF] dark:bg-blue-600/20 border-[#2563EB]/30 text-[#2563EB] dark:text-blue-400'
                : 'bg-white dark:bg-slate-800 border-[#CBD5E1] dark:border-slate-700'
            }`}
          >
            <Replace className="w-3.5 h-3.5" /> Find
          </button>
          <button type="button" onClick={() => transformContent((s) => s.toUpperCase(), 'UPPERCASE')} className="px-2 py-1 rounded-lg bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 text-xs font-semibold cursor-pointer">AA</button>
          <button type="button" onClick={() => transformContent((s) => s.toLowerCase(), 'lowercase')} className="px-2 py-1 rounded-lg bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 text-xs font-semibold cursor-pointer">aa</button>
          <button type="button" onClick={() => transformContent((s) => s.replace(/\w\S*/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()), 'Title Case')} className="px-2 py-1 rounded-lg bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 text-xs font-semibold cursor-pointer">Aa</button>
          <button
            type="button"
            onClick={() =>
              transformContent(
                (s) =>
                  s
                    .replace(/(?:^\w|[A-Z]|\b\w)/g, (l, idx) => (idx === 0 ? l.toLowerCase() : l.toUpperCase()))
                    .replace(/\s+/g, ''),
                'camelCase'
              )
            }
            className="px-2 py-1 rounded-lg bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 text-[11px] font-mono font-semibold cursor-pointer"
          >
            aB
          </button>
          <button
            type="button"
            onClick={() =>
              transformContent(
                (s) => s.toLowerCase().replace(/[^a-zA-Z0-9\s]/g, '').trim().replace(/\s+/g, '-'),
                'kebab-case'
              )
            }
            className="px-2 py-1 rounded-lg bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 text-[11px] font-mono font-semibold cursor-pointer"
          >
            a-b
          </button>
          <button
            type="button"
            onClick={() =>
              transformContent(
                (s) => s.toLowerCase().replace(/[^a-zA-Z0-9\s]/g, '').trim().replace(/\s+/g, '_'),
                'snake_case'
              )
            }
            className="px-2 py-1 rounded-lg bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 text-[11px] font-mono font-semibold cursor-pointer"
          >
            a_b
          </button>
          <button type="button" onClick={() => transformContent((s) => s.split('\n').map((l, i) => `${i + 1}. ${l}`).join('\n'), 'Numbered lines')} title="Number Lines" className="p-1.5 rounded-lg bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 cursor-pointer"><ListOrdered className="w-3.5 h-3.5" /></button>
          <button type="button" onClick={() => transformContent((s) => `${s}${s && !s.endsWith('\n') ? '\n' : ''}- [ ] `, 'Checklist added')} title="Checklist" className="p-1.5 rounded-lg bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 cursor-pointer"><ListChecks className="w-3.5 h-3.5" /></button>
          <button type="button" onClick={() => transformContent((s) => `${s}${s && !s.endsWith('\n') ? '\n' : ''}[${new Date().toLocaleString()}] `, 'Timestamp')} title="Timestamp" className="p-1.5 rounded-lg bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 cursor-pointer"><Clock className="w-3.5 h-3.5" /></button>
          <button type="button" onClick={() => transformContent((s) => s.split('\n').sort((a, b) => a.localeCompare(b)).join('\n'), 'Sorted A-Z')} className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 text-xs font-medium cursor-pointer"><SortAsc className="w-3.5 h-3.5" /> Sort</button>
          <button type="button" onClick={() => transformContent((s) => Array.from(new Set(s.split('\n'))).join('\n'), 'Deduplicated')} className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 text-xs font-medium cursor-pointer"><Eraser className="w-3.5 h-3.5" /> Dedupe</button>
        </div>

        {/* Export Actions */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(content).catch(() => {});
              setCopied(true);
              setTimeout(() => setCopied(false), 1800);
            }}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 text-xs font-medium cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
          <button type="button" onClick={() => handleDownload('doc')} className="px-2 py-1 rounded-lg bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 text-xs font-semibold text-blue-600 cursor-pointer">.DOC</button>
          <button type="button" onClick={() => handleDownload('txt')} className="px-2 py-1 rounded-lg bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 text-xs font-semibold cursor-pointer">.TXT</button>
          <button type="button" onClick={() => handleDownload('md')} className="px-2 py-1 rounded-lg bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 text-xs font-semibold cursor-pointer">.MD</button>
          <button type="button" onClick={() => handleDownload('html')} className="px-2 py-1 rounded-lg bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 text-xs font-semibold text-emerald-600 cursor-pointer">.HTML</button>
          <button type="button" onClick={() => window.print()} className="p-1.5 rounded-lg bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 cursor-pointer" title="Print"><Printer className="w-3.5 h-3.5" /></button>
        </div>
      </div>

      {/* FIND & REPLACE BAR */}
      {findOpen && (
        <div className="px-4 py-2 bg-white dark:bg-[#111827] border-b border-[#E5E7EB] dark:border-slate-800 flex flex-wrap items-center gap-2 text-xs">
          <input
            type="text"
            value={findText}
            onChange={(e) => setFindText(e.target.value)}
            placeholder="Find..."
            className="px-2.5 py-1 rounded-lg bg-[#F8FAFC] dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 outline-none"
          />
          <input
            type="text"
            value={replaceText}
            onChange={(e) => setReplaceText(e.target.value)}
            placeholder="Replace with..."
            className="px-2.5 py-1 rounded-lg bg-[#F8FAFC] dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 outline-none"
          />
          <button
            type="button"
            onClick={() => setUseRegex((r) => !r)}
            title="Toggle Regular Expression"
            className={`px-2.5 py-1 rounded-lg border font-mono font-bold cursor-pointer ${
              useRegex
                ? 'bg-[#EFF6FF] dark:bg-blue-600/20 border-[#2563EB] text-[#2563EB]'
                : 'bg-[#F8FAFC] dark:bg-slate-800 border-[#CBD5E1] dark:border-slate-700'
            }`}
          >
            .*
          </button>
          <button
            type="button"
            onClick={() => {
              if (!findText) return;
              try {
                const next = useRegex
                  ? content.replace(new RegExp(findText, 'g'), replaceText)
                  : content.split(findText).join(replaceText);
                updateContentWithHistory(next);
                showToast('Replaced all occurrences');
              } catch {
                showToast('Invalid regular expression');
              }
            }}
            className="px-3 py-1 rounded-lg bg-[#2563EB] text-white font-semibold cursor-pointer"
          >
            Replace All
          </button>
          <button type="button" onClick={() => setFindOpen(false)} className="ml-auto p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* CLOUD LOGIN / REGISTER MODAL */}
      {authModalOpen && (
        <div className="fixed inset-0 z-[120] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E5E7EB] dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <Cloud className="w-4 h-4 text-[#2563EB]" />
                {authMode === 'login' ? 'Sign In for Cloud Save' : 'Create Visitor Account'}
              </h3>
              <button type="button" onClick={() => setAuthModalOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAuthSubmit} className="p-5 space-y-3">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Optional: Sign in to sync your local notes to the Cloud across devices.
              </p>
              {authError && (
                <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-900/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-600 dark:text-rose-300">
                  {authError}
                </div>
              )}
              <input
                type="text"
                required
                value={authUsername}
                onChange={(e) => setAuthUsername(e.target.value)}
                placeholder="Username"
                className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 text-xs outline-none"
              />
              <input
                type="password"
                required
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                placeholder="Password"
                className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 text-xs outline-none"
              />
              <button
                type="submit"
                disabled={authLoading}
                className="w-full py-2.5 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {authLoading ? 'Please wait...' : authMode === 'login' ? 'Sign In' : 'Create Account'}
              </button>
              <div className="text-center text-xs text-slate-500">
                {authMode === 'login' ? (
                  <button type="button" onClick={() => { setAuthMode('register'); setAuthError(''); }} className="text-[#2563EB] hover:underline cursor-pointer">
                    Need an account? Register
                  </button>
                ) : (
                  <button type="button" onClick={() => { setAuthMode('login'); setAuthError(''); }} className="text-[#2563EB] hover:underline cursor-pointer">
                    Already have an account? Sign In
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MAIN BODY */}
      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        {/* LEFT NOTES RAIL */}
        <aside
          className={`shrink-0 bg-white dark:bg-[#111827] border-r border-[#E5E7EB] dark:border-slate-800 flex flex-col transition-all duration-200 ${
            railCollapsed ? 'w-[44px]' : 'w-[240px]'
          }`}
        >
          {railCollapsed ? (
            <div className="flex flex-col items-center py-3 gap-3">
              <button type="button" onClick={() => setRailCollapsed(false)} title="Expand Notes" className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                <PanelLeftOpen className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <>
              <div className="p-2.5 border-b border-[#E5E7EB] dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Local Notes ({notes.length})
                  </span>
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={handleDuplicateNote} title="Duplicate" className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                      <CopyPlus className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={() => setRailCollapsed(true)} title="Collapse" className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                      <PanelLeftClose className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search notes..."
                    className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-[#F8FAFC] dark:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 text-xs outline-none"
                  />
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
                {sortedFilteredNotes.map((n) => {
                  const active = n.id === activeNoteId;
                  return (
                    <div
                      key={n.id}
                      onClick={() => selectNote(n)}
                      className={`group p-2.5 rounded-xl border cursor-pointer transition-all ${
                        active
                          ? 'bg-[#EFF6FF] dark:bg-blue-600/15 border-[#2563EB]/40'
                          : 'bg-[#F8FAFC] dark:bg-slate-800/60 border-transparent hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold truncate flex items-center gap-1">
                          {n.isPinned && <Pin className="w-3 h-3 text-amber-500 shrink-0" />}
                          {n.isLocked && <Lock className="w-3 h-3 text-rose-500 shrink-0" />}
                          {n.title || 'Untitled'}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteNote(n.id);
                          }}
                          className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-rose-100 dark:hover:bg-rose-900/40 text-rose-500 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                      <div className="text-[10px] text-slate-400 mt-1 truncate">
                        {n.isLocked ? 'Locked note' : n.content.slice(0, 48) || 'Empty note'}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="p-2.5 border-t border-[#E5E7EB] dark:border-slate-800">
                <button
                  type="button"
                  onClick={handleNewNote}
                  className="w-full py-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> New Local Note
                </button>
              </div>
            </>
          )}
        </aside>

        {/* EDITOR CANVAS */}
        <main className="flex-1 flex flex-col min-w-0 p-4 sm:p-6 overflow-hidden">
          {toastMsg && (
            <div className="fixed top-28 right-6 z-50 px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-xs font-semibold shadow-xl flex items-center gap-2 border border-slate-700">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              {toastMsg}
            </div>
          )}

          {needsUnlock ? (
            <div className="flex-1 flex items-center justify-center">
              <div className="max-w-sm w-full bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-slate-800 rounded-2xl p-6 text-center space-y-4 shadow-lg">
                <Lock className="w-8 h-8 text-rose-500 mx-auto" />
                <div>
                  <h3 className="text-sm font-bold">This Note is Locked</h3>
                  <p className="text-xs text-slate-500 mt-1">Enter your local PIN to view &amp; edit.</p>
                </div>
                <input
                  type="password"
                  value={unlockInput}
                  onChange={(e) => setUnlockInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && unlockInput === activeNote?.pinCode) {
                      setUnlockedNoteIds((prev) => ({ ...prev, [activeNoteId]: true }));
                    }
                  }}
                  placeholder="Enter PIN..."
                  className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 text-center text-sm outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (unlockInput === activeNote?.pinCode) {
                      setUnlockedNoteIds((prev) => ({ ...prev, [activeNoteId]: true }));
                    } else {
                      showToast('Incorrect PIN');
                    }
                  }}
                  className="w-full py-2 rounded-xl bg-[#2563EB] text-white text-xs font-bold cursor-pointer"
                >
                  Unlock Note
                </button>
              </div>
            </div>
          ) : editorFlavor === 'word' ? (
            /* MS WORD-STYLE NOTEPAD CANVAS WITH RULER, GRIDLINES, MARGINS & PAGE LAYOUT */
            <div className="flex-1 min-h-0 overflow-auto flex flex-col items-center">
              <div
                className={`w-full flex flex-col bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-slate-800 rounded-2xl shadow-md overflow-hidden min-h-full ${
                  pageLayout === 'page' ? 'max-w-[820px]' : ''
                }`}
              >
                {/* Horizontal Ruler */}
                {showRuler && (
                  <div className="h-6 shrink-0 bg-[#F8FAFC] dark:bg-[#0D131F] border-b border-[#E5E7EB] dark:border-slate-800 px-3 flex items-end justify-between text-[9px] font-mono text-slate-400 select-none overflow-hidden">
                    {Array.from({ length: 17 }).map((_, i) => (
                      <div key={i} className="flex flex-col items-center">
                        <span>{i}</span>
                        <span className="w-px h-1.5 bg-slate-300 dark:bg-slate-700" />
                      </div>
                    ))}
                  </div>
                )}

                <div
                  ref={wordEditorRef}
                  contentEditable
                  suppressContentEditableWarning
                  onInput={(e) => {
                    const nextHtml = e.currentTarget.innerHTML;
                    const nextText = e.currentTarget.innerText;
                    setHtmlContent(nextHtml);
                    setContent(nextText);
                    saveCurrentNote(title, nextText, isPinned, isLocked, undefined, nextHtml);
                  }}
                  style={{
                    fontSize: `${fontSize}px`,
                    lineHeight: lineSpacing,
                    padding: marginPadding,
                    backgroundImage: showGridlines
                      ? isDark
                        ? 'linear-gradient(to right, rgba(148,163,184,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.12) 1px, transparent 1px)'
                        : 'linear-gradient(to right, rgba(148,163,184,0.2) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.2) 1px, transparent 1px)'
                      : undefined,
                    backgroundSize: showGridlines ? '24px 24px' : undefined,
                  }}
                  className={`flex-1 outline-none min-h-[500px] ${fontClass} [&_h1]:text-2xl [&_h1]:font-bold [&_h1]:mb-2 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:mb-2 [&_h3]:text-lg [&_h3]:font-semibold [&_ul]:list-disc [&_ul]:ml-6 [&_ol]:list-decimal [&_ol]:ml-6`}
                />
              </div>
            </div>
          ) : (
            /* NOTEPAD++ CODE / MARKDOWN WORKSPACE */
            <div className={`flex-1 min-h-0 grid gap-4 ${viewMode === 'split' ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'}`}>
              {(viewMode === 'write' || viewMode === 'split') && (
                <div className="flex w-full h-full rounded-2xl bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-slate-800 shadow-sm overflow-hidden">
                  {showLineNumbers && !wordWrap && (
                    <div
                      ref={gutterRef}
                      style={{ fontSize: `${fontSize}px`, lineHeight: lineSpacing }}
                      className="py-5 sm:py-7 px-3 bg-[#F8FAFC] dark:bg-[#0D131F] border-r border-[#E5E7EB] dark:border-slate-800 text-right font-mono text-slate-400 select-none overflow-hidden shrink-0 min-w-[44px]"
                    >
                      {Array.from({ length: stats.lines }).map((_, i) => (
                        <div key={i}>{i + 1}</div>
                      ))}
                    </div>
                  )}
                  <textarea
                    value={content}
                    onScroll={(e) => {
                      if (gutterRef.current) gutterRef.current.scrollTop = e.currentTarget.scrollTop;
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Tab') {
                        e.preventDefault();
                        const el = e.currentTarget;
                        const start = el.selectionStart;
                        const end = el.selectionEnd;
                        const nextVal = content.slice(0, start) + '  ' + content.slice(end);
                        updateContentWithHistory(nextVal);
                        requestAnimationFrame(() => {
                          el.selectionStart = el.selectionEnd = start + 2;
                        });
                      }
                    }}
                    onChange={(e) => {
                      updateContentWithHistory(e.target.value);
                    }}
                    placeholder="Start typing code, Markdown, or notes (Tab indents)..."
                    style={{ fontSize: `${fontSize}px`, lineHeight: lineSpacing }}
                    className={`flex-1 h-full p-5 sm:p-7 bg-transparent outline-none resize-none ${
                      fontStyle === 'sans' ? 'font-mono' : fontClass
                    } ${wordWrap ? 'whitespace-pre-wrap' : 'whitespace-pre overflow-x-auto'}`}
                  />
                </div>
              )}

              {(viewMode === 'preview' || viewMode === 'split') && (
                <div
                  className="w-full h-full p-5 sm:p-7 rounded-2xl bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-slate-800 shadow-sm overflow-y-auto text-sm leading-relaxed"
                  dangerouslySetInnerHTML={{ __html: renderSimpleMarkdown(content) }}
                />
              )}
            </div>
          )}

          {/* BOTTOM STATS BAR */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
            <div className="flex flex-wrap items-center gap-3">
              <span><strong>{stats.words}</strong> words</span>
              <span><strong>{stats.chars}</strong> chars ({stats.charsNoSpaces} no spaces)</span>
              <span><strong>{stats.sentences}</strong> sentences</span>
              <span><strong>{stats.paragraphs}</strong> paragraphs</span>
              <span><strong>{stats.lines}</strong> lines</span>
              <span>~{stats.mins}m read • ~{stats.speakMins}m speak</span>
            </div>
            <div>
              {editorFlavor === 'npp' ? 'Notepad++ • UTF-8 • LF • ' : 'Notepad (Word Layout) • '}
              100% Offline • Stored locally in browser
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

// Copyright (c) 2026 Isuru Sameera (https://adins.lk)
