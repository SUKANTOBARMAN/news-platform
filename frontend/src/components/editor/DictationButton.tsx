import { useEffect, useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import { Mic, MicOff } from "lucide-react";

import { useToast } from "@/components/common/UiFeedback";
import { hasSpeechApi, parseDictation } from "@/lib/dictation";

/* eslint-disable @typescript-eslint/no-explicit-any */

/** ব্রাউজারের Web Speech API দিয়ে বাংলা ডিক্টেশন (Chrome/Edge)। অডিও ব্রাউজার-নির্মাতার সার্ভারে যায়। */
export default function DictationButton({ editor }: { editor: Editor }) {
  const toast = useToast();
  const [on, setOn] = useState(false);
  const [interim, setInterim] = useState("");
  const rec = useRef<any>(null);
  const wanted = useRef(false);
  const supported = hasSpeechApi();

  function insert(finalText: string) {
    const pieces = parseDictation(finalText);
    editor.commands.focus();
    pieces.forEach((p, i) => {
      if ("newline" in p) {
        editor.commands.splitBlock();
      } else {
        const prevIsText = i > 0 && !("newline" in pieces[i - 1]);
        const from = editor.state.selection.from;
        const before = editor.state.doc.textBetween(Math.max(0, from - 1), from, "\n");
        const needSpace = !prevIsText && before !== "" && !/[\s\n(]/.test(before) && !/^[।,;:?!]/.test(p.text);
        editor.commands.insertContent((needSpace ? " " : "") + p.text);
      }
    });
  }

  function start() {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const r = new SR();
    r.lang = "bn-BD";
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e: any) => {
      let tmp = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) insert(res[0].transcript);
        else tmp += res[0].transcript;
      }
      setInterim(tmp);
    };
    r.onerror = (e: any) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        toast.error("মাইক্রোফোনের অনুমতি দেওয়া হয়নি — ব্রাউজারের সাইট-সেটিংসে অনুমতি দিন");
        wanted.current = false; setOn(false);
      } else if (e.error === "language-not-supported") {
        toast.error("এই ব্রাউজারে বাংলা ডিক্টেশন সমর্থিত নয়");
        wanted.current = false; setOn(false);
      } else if (e.error === "network") {
        toast.error("ডিক্টেশনের জন্য ইন্টারনেট সংযোগ দরকার");
        wanted.current = false; setOn(false);
      }
    };
    r.onend = () => { setInterim(""); if (wanted.current) { try { r.start(); } catch { /* ignore */ } } else setOn(false); };
    rec.current = r;
    wanted.current = true;
    try { r.start(); setOn(true); } catch { toast.error("ডিক্টেশন শুরু করা যায়নি"); }
  }

  function stop() { wanted.current = false; rec.current?.stop(); setOn(false); setInterim(""); }

  useEffect(() => () => { wanted.current = false; rec.current?.abort?.(); }, []);

  return (
    <>
      <button
        type="button"
        className={`icon-btn${on ? " icon-btn-active dict-on" : ""}`}
        disabled={!supported}
        aria-pressed={on}
        title={supported ? (on ? "ডিক্টেশন বন্ধ করুন" : "বলে লিখুন (বাংলা) — \"দাঁড়ি\", \"কমা\", \"নতুন অনুচ্ছেদ\" বললে চিহ্ন বসে। অডিও ব্রাউজারের সার্ভারে যায়।") : "এই ব্রাউজারে ডিক্টেশন নেই (Chrome বা Edge ব্যবহার করুন)"}
        onClick={() => (on ? stop() : start())}
      >
        {supported ? <Mic size={16} /> : <MicOff size={16} />}
      </button>
      {on && <span className="dict-live" role="status">🎙 শুনছি… {interim}</span>}
    </>
  );
}
