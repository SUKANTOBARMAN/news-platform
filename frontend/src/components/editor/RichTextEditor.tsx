import { useCallback, useEffect, useRef, useState } from "react";
import Collaboration from "@tiptap/extension-collaboration";
import CollaborationCaret from "@tiptap/extension-collaboration-caret";
import type { CollabAccess } from "@/api/collab";
import CollabBar from "@/components/editor/CollabBar";
import { createCollabSession, readPeers, type CollabSession, type Peer } from "@/lib/collabSession";
import DragHandle from "@tiptap/extension-drag-handle-react";
import { GripVertical } from "lucide-react";
import { EditorContent, useEditor, type JSONContent } from "@tiptap/react";
import "@/components/editor/editor.css";
import "@/components/editor/richContent.css";

import { uploadMedia } from "@/api/media";
import { useToast } from "@/components/common/UiFeedback";
import type { AutosaveStatus } from "@/components/editor/AutosaveIndicator";
import BubbleToolbar from "@/components/editor/BubbleToolbar";
import EditorFooter from "@/components/editor/EditorFooter";
import EditorialCommentsSidebar from "@/components/editor/EditorialCommentsSidebar";
import { getEditorOnlyExtensions } from "@/components/editor/extensions/editorExtensions";
import FixedToolbar from "@/components/editor/FixedToolbar";
import MediaToolbarButtons from "@/components/editor/MediaToolbarButtons";
import FactCheckPanel from "@/components/editor/FactCheckPanel";
import RelatedCardPicker from "@/components/editor/RelatedCardPicker";
import EmbedPastePrompt from "@/components/editor/EmbedPastePrompt";
import SuggestionsPanel from "@/components/editor/SuggestionsPanel";
import TableOfContents from "@/components/editor/TableOfContents";
import { useDebouncedCallback } from "@/hooks/useDebounce";
import { classifySaveError, SaveBlockedError, SaveConflictError } from "@/lib/editorSave";
import { getMediaUrl } from "@/lib/utils";

interface RichTextEditorProps {
  content?: JSONContent | string;
  onChange: (content: JSONContent) => void;
  /** সফল হলে resolve; সংঘর্ষ/লক হলে SaveConflictError/SaveBlockedError throw করুন (classifySaveError দিয়ে) */
  onAutosave?: (content: JSONContent, opts?: { baseVersion?: number; collab?: boolean }) => Promise<void>;
  placeholder?: string;
  articleId?: number;
  /** প্রিভিউ মোড: লেখা বন্ধ, পাঠক যেভাবে দেখবে সেভাবে */
  preview?: boolean;
  /** অন্য কেউ লক ধরে থাকলে কারণসহ শুধু-পড়া মোড */
  readOnlyReason?: string | null;
  /** ব্রাউজারে অসংরক্ষিত লেখার ব্যাকআপ রাখার কী (যেমন "article:12") */
  backupKey?: string;
  onSaved?: () => void;
  /** সাজেশন মোডে লেখক হিসেবে যাবে */
  suggestAuthor?: { id: number | null; name: string };
  /** সহ-সম্পাদনার অনুমতি/তথ্য (সার্ভার enabled=true বললে) */
  collabAccess?: CollabAccess | null;
}

const RETRY_DELAYS = [3000, 10000, 30000];

function RichTextEditorInner({
  content,
  onChange,
  onAutosave,
  articleId,
  preview = false,
  readOnlyReason = null,
  backupKey,
  onSaved,
  suggestAuthor,
  collab,
  onFallback,
}: RichTextEditorProps & { collab?: CollabSession; onFallback?: () => void }) {
  const toast = useToast();
  const [status, setStatus] = useState<AutosaveStatus>("idle");
  const [statusMsg, setStatusMsg] = useState("");
  const [conflictVersion, setConflictVersion] = useState<number | null>(null);
  const [restore, setRestore] = useState<JSONContent | null>(null);
  const [theme, setTheme] = useState<"light" | "dark">(
    () => (localStorage.getItem("editor_theme") as "light" | "dark") ?? "light",
  );
  const [activeCommentKey, setActiveCommentKey] = useState<string | null>(null);

  const [online, setOnline] = useState(typeof navigator === "undefined" ? true : navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true), off = () => setOnline(false);
    window.addEventListener("online", on); window.addEventListener("offline", off);
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); };
  }, []);
  const [peers, setPeers] = useState<Peer[]>([]);
  const [collabStatus, setCollabStatus] = useState<"connecting" | "connected" | "disconnected">("connecting");
  const [synced, setSynced] = useState(!collab);
  const [localOk, setLocalOk] = useState(false); // এই ডিভাইসে আগে সিঙ্ক হওয়া কপি আছে (অফলাইনে লেখা যাবে)
  const syncedRef = useRef(!collab);
  const isLeader = useRef(!collab);
  const latest = useRef<JSONContent | null>(null);
  const dirty = useRef(false);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const attempt = useRef(0);
  const saving = useRef(false);

  function toggleTheme() {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    localStorage.setItem("editor_theme", next);
  }

  const bkey = backupKey ? `editor_backup:${backupKey}` : null;
  const writeBackup = useDebouncedCallback((json: JSONContent) => {
    if (!bkey) return;
    try {
      localStorage.setItem(bkey, JSON.stringify({ json, ts: Date.now() }));
    } catch {
      /* স্টোরেজ পূর্ণ — উপেক্ষা */
    }
  }, 400);

  const doSave = useCallback(
    async (opts?: { baseVersion?: number }) => {
      if (!onAutosave || !latest.current || saving.current) return;
      const json = latest.current;
      saving.current = true;
      setStatus("saving");
      try {
        await onAutosave(json, { ...opts, collab: !!collab });
        attempt.current = 0;
        setConflictVersion(null);
        setStatusMsg("");
        if (latest.current === json) {
          dirty.current = false;
          if (bkey) localStorage.removeItem(bkey);
          setStatus("saved");
        } else {
          // সেভ চলাকালে আরও লেখা হয়েছে — আবার
          setStatus("pending");
          saving.current = false;
          void doSave();
          return;
        }
        onSaved?.();
      } catch (raw) {
        const e = classifySaveError(raw);
        if (e instanceof SaveConflictError) {
          setConflictVersion(e.currentVersion);
          setStatusMsg(e.message);
          setStatus("conflict");
        } else if (e instanceof SaveBlockedError) {
          setStatusMsg(e.message);
          setStatus("blocked");
        } else if (attempt.current < RETRY_DELAYS.length) {
          setStatus("error");
          setStatusMsg("সংযোগ সমস্যা — আবার চেষ্টা হচ্ছে");
          retryTimer.current = setTimeout(() => {
            saving.current = false;
            void doSave();
          }, RETRY_DELAYS[attempt.current++]);
          return;
        } else {
          setStatus("error");
          setStatusMsg("বারবার চেষ্টা করেও সেভ হয়নি। লেখা এই ব্রাউজারে সংরক্ষিত আছে।");
        }
      } finally {
        if (!retryTimer.current) saving.current = false;
        else if (status !== "error") saving.current = false;
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [onAutosave, bkey, onSaved],
  );

  const debouncedSave = useDebouncedCallback(() => {
    retryTimer.current && clearTimeout(retryTimer.current);
    retryTimer.current = null;
    saving.current = false;
    attempt.current = 0;
    void doSave();
  }, 1200);

  const editor = useEditor({
    extensions: [
      ...getEditorOnlyExtensions(
        {
          uploadImage: async (file) => {
            const asset = await uploadMedia(file);
            return { src: getMediaUrl(asset.file_path), alt: asset.alt_text ?? "" };
          },
          onError: (m) => toast.error(m),
          onInfo: (m) => toast.success(m),
        },
        !!collab,
      ),
      ...(collab
        ? [
            Collaboration.configure({ document: collab.ydoc }),
            CollaborationCaret.configure({ provider: collab.provider, user: { name: collab.access.user.name, color: collab.access.user.color } }),
          ]
        : []),
    ],
    // সহ-সম্পাদনায় শুরুর লেখা Yjs থেকে আসে (নিচের seed লজিক)
    content: collab ? undefined : (content ?? ""),
    // শব্দ গণনা ও টুলবারের সক্রিয় অবস্থা প্রতি পরিবর্তনে হালনাগাদ হবে
    shouldRerenderOnTransaction: true,
    editorProps: { attributes: { lang: "bn", spellcheck: "true" } },
    onUpdate: ({ editor }) => {
      const json = editor.getJSON();
      latest.current = json;
      onChange(json);
      if (collab) {
        // শুধু "নেতা" ক্লায়েন্ট সার্ভারে সেভ করে — বাকিরা Yjs দিয়ে সিঙ্ক থাকে
        if (isLeader.current && syncedRef.current && onAutosave) {
          dirty.current = true;
          setStatus("pending");
          debouncedSave();
        }
        return;
      }
      dirty.current = true;
      writeBackup(json);
      if (onAutosave) {
        setStatus("pending");
        debouncedSave();
      }
    },
  });

  useEffect(() => {
    if (!editor || !suggestAuthor) return;
    (editor.storage as unknown as Record<string, { author: unknown }>).suggestions.author = suggestAuthor;
  }, [editor, suggestAuthor]);

  // প্রিভিউ বা লক থাকলে লেখা বন্ধ
  useEffect(() => {
    editor?.setEditable(!preview && !readOnlyReason && (!collab || (collab.access.can_write && (synced || localOk))));
  }, [editor, preview, readOnlyReason, collab, synced, localOk]);

  // ── সহ-সম্পাদনা: সংযোগ অবস্থা, উপস্থিতি, নেতা নির্বাচন, প্রথম লেখা বসানো ──
  const debouncedSaveRef = useRef(debouncedSave);
  debouncedSaveRef.current = debouncedSave;
  const contentRef = useRef(content);
  contentRef.current = content;
  useEffect(() => {
    if (!collab || !editor) return;
    const { provider, ydoc } = collab;
    const refresh = () => {
      const { peers: p, leaderId } = readPeers(collab);
      setPeers(p);
      const was = isLeader.current;
      isLeader.current = leaderId !== null && leaderId === provider.awareness?.clientID;
      if (isLeader.current && !was && syncedRef.current) {
        // নতুন নেতা: আগের নেতার না-সেভ-হওয়া পরিবর্তন থাকলে সেভ করে নেয়
        latest.current = editor.getJSON();
        dirty.current = true;
        debouncedSaveRef.current();
      }
    };
    const aw = provider.awareness;
    aw?.on("change", refresh);
    refresh();

    const onStatus = ({ status: st }: { status: string }) => setCollabStatus(st === "connected" ? "connected" : st === "connecting" ? "connecting" : "disconnected");
    provider.on("status", onStatus);

    const meta = ydoc.getMap("meta");
    void collab.localReady.then(() => { if (meta.get("seeded")) setLocalOk(true); });
    const fragment = ydoc.getXmlFragment("default");
    let seeding = false;
    const trySeed = () => {
      if (!collab.access.can_write || seeding) return;
      if (meta.get("seeded") || fragment.length > 0) return;
      seeding = true;
      provider.sendStateless(JSON.stringify({ type: "seed-request" }));
    };
    const onStateless = ({ payload }: { payload: string }) => {
      let m: { type?: string } = {};
      try { m = JSON.parse(payload); } catch { return; }
      if (m.type === "seed-granted") {
        if (!meta.get("seeded") && fragment.length === 0) {
          const c = contentRef.current;
          if (c) editor.commands.setContent(c, { emitUpdate: false });
        }
        meta.set("seeded", true);
        seeding = false;
      } else if (m.type === "seed-denied") {
        seeding = false;
        // অন্য কেউ বসাচ্ছে — তার লেখা সিঙ্ক হয়ে আসবে; না এলে আবার চেষ্টা
        setTimeout(trySeed, 2500);
      }
    };
    provider.on("stateless", onStateless);
    const onSynced = () => { syncedRef.current = true; setSynced(true); trySeed(); };
    provider.on("synced", onSynced);
    if (provider.isSynced) onSynced();

    return () => {
      aw?.off("change", refresh);
      provider.off("status", onStatus);
      provider.off("stateless", onStateless);
      provider.off("synced", onSynced);
    };
  }, [collab, editor]);

  // অসংরক্ষিত লেখা ব্রাউজারে থাকলে ফিরিয়ে আনার প্রস্তাব
  useEffect(() => {
    if (!bkey || !editor || collab) return;
    try {
      const raw = localStorage.getItem(bkey);
      if (!raw) return;
      const b = JSON.parse(raw) as { json: JSONContent };
      if (JSON.stringify(b.json) !== JSON.stringify(editor.getJSON())) setRestore(b.json);
      else localStorage.removeItem(bkey);
    } catch {
      /* নষ্ট ব্যাকআপ — উপেক্ষা */
    }
  }, [bkey, editor]);

  // সেভ না হওয়া অবস্থায় ট্যাব বন্ধ করতে গেলে সতর্কবার্তা
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      retryTimer.current && clearTimeout(retryTimer.current);
    };
  }, []);

  // নেটওয়ার্ক ফিরলে সঙ্গে সঙ্গে আবার চেষ্টা
  useEffect(() => {
    const online = () => {
      if (dirty.current && (status === "error")) {
        retryTimer.current && clearTimeout(retryTimer.current);
        retryTimer.current = null;
        saving.current = false;
        attempt.current = 0;
        void doSave();
      }
    };
    window.addEventListener("online", online);
    return () => window.removeEventListener("online", online);
  }, [status, doSave]);

  const [relatedOpen, setRelatedOpen] = useState(false);
  useEffect(() => {
    const open = () => setRelatedOpen(true);
    window.addEventListener("editor:related", open);
    return () => window.removeEventListener("editor:related", open);
  }, []);

  if (!editor) return null;

  function retryNow() {
    retryTimer.current && clearTimeout(retryTimer.current);
    retryTimer.current = null;
    saving.current = false;
    attempt.current = 0;
    void doSave();
  }

  return (
    <div className="rich-text-editor-layout">
      <div className="rich-text-editor-wrapper">
        <div className={`rich-text-editor editor-theme-${theme}${preview ? " is-preview" : ""}`}>
          {!collab && !online && <div className="editor-banner is-warn">আপনি অফলাইন — লেখা এই ব্রাউজারে জমছে, ইন্টারনেট ফিরলে নিজে সেভ হবে। পেজ বন্ধ করবেন না।</div>}
          {collab && !preview && <CollabBar peers={peers} status={collabStatus} canWrite={collab.access.can_write} synced={synced || localOk} onFallback={onFallback} maxWriters={collab.access.max_writers} />}
          {!preview && <FixedToolbar editor={editor} theme={theme} onToggleTheme={toggleTheme} />}
          {!preview && <MediaToolbarButtons editor={editor} />}
          {!preview && <BubbleToolbar editor={editor} onCommentAdded={setActiveCommentKey} />}

          {!preview && <SuggestionsPanel editor={editor} canResolve={!readOnlyReason} />}
          {!preview && <FactCheckPanel editor={editor} canEdit={!readOnlyReason} />}
          {!preview && <EmbedPastePrompt editor={editor} />}
          {!preview && <RelatedCardPicker editor={editor} open={relatedOpen} onClose={() => setRelatedOpen(false)} currentArticleId={articleId} />}
          {readOnlyReason && <div className="editor-banner is-warn" role="alert">🔒 {readOnlyReason}</div>}
          {restore && !preview && (
            <div className="editor-banner is-info" role="alert">
              এই ব্রাউজারে এমন লেখা পাওয়া গেছে যা সার্ভারে সেভ হয়নি।
              <button type="button" onClick={() => { editor.commands.setContent(restore, { emitUpdate: true }); setRestore(null); toast.success("লেখা ফিরিয়ে আনা হয়েছে"); }}>ফিরিয়ে আনুন</button>
              <button type="button" onClick={() => { if (bkey) localStorage.removeItem(bkey); setRestore(null); }}>বাদ দিন</button>
            </div>
          )}
          {status === "conflict" && (
            <div className="editor-banner is-error" role="alert">
              ⚠ {statusMsg}। আপনার লেখা এই ব্রাউজারে সুরক্ষিত আছে।
              <button type="button" onClick={() => window.location.reload()}>সার্ভারের সংস্করণ দেখুন</button>
              <button type="button" onClick={() => { if (conflictVersion !== null) { saving.current = false; void doSave({ baseVersion: conflictVersion }); } }}>আমার লেখাই রাখুন (ওভাররাইট)</button>
            </div>
          )}
          {status === "blocked" && <div className="editor-banner is-error" role="alert">⚠ {statusMsg}</div>}
          {status === "error" && (
            <div className="editor-banner is-warn" role="alert">
              {statusMsg}
              <button type="button" onClick={retryNow}>এখনই আবার চেষ্টা করুন</button>
            </div>
          )}

          {!preview && !readOnlyReason && (
            <DragHandle editor={editor} className="block-drag-handle">
              <span title="টেনে সরান" aria-label="ব্লক টেনে সরান"><GripVertical size={16} /></span>
            </DragHandle>
          )}
          <EditorContent editor={editor} className="editor-content-area" />
          <EditorFooter editor={editor} status={status} />
        </div>
        <TableOfContents editor={editor} />
      </div>

      {articleId && !preview && (
        <EditorialCommentsSidebar
          articleId={articleId}
          editor={editor}
          activeCommentKey={activeCommentKey}
          onActiveCommentKeyChange={setActiveCommentKey}
        />
      )}
    </div>
  );
}

/** সার্ভার সহ-সম্পাদনা চালু বললে Yjs সেশন খুলে ভেতরের এডিটর দেখায়; নইলে আগের মতোই ক্লাসিক। */
export default function RichTextEditor(props: RichTextEditorProps) {
  const { collabAccess, articleId } = props;
  const [fallback, setFallback] = useState(false);
  const useCollab = !!(collabAccess?.enabled && articleId && props.onAutosave) && !fallback;
  const [session, setSession] = useState<CollabSession | null>(null);

  useEffect(() => {
    if (!useCollab || !articleId || !collabAccess) return;
    let cancelled = false;
    let created: CollabSession | null = null;
    void createCollabSession(articleId, collabAccess).then((s) => {
      if (cancelled) { s.destroy(); return; }
      created = s;
      setSession(s);
    });
    return () => {
      cancelled = true;
      created?.destroy();
      setSession(null);
    };
  }, [useCollab, articleId, collabAccess]);

  if (useCollab) {
    if (!session) return <div className="editor-banner is-info">সহ-সম্পাদনা সংযোগ হচ্ছে…</div>;
    return <RichTextEditorInner key={`collab-${articleId}`} {...props} collab={session} onFallback={() => setFallback(true)} />;
  }
  return <RichTextEditorInner {...props} />;
}
