import { useState, useEffect, useRef, useCallback } from "react";
import {
  MessageCircle, Send, Phone, ClipboardList, Star, FileText, Link as LinkIcon,
  QrCode, Settings2, BarChart3, Plus, Trash2, ArrowUp, ArrowDown, Eye, EyeOff,
  CheckCircle2, Circle, Package, X, RotateCcw, ExternalLink, Smartphone, Lock, Unlock,
  Save, RefreshCw
} from "lucide-react";

import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

// -------------------------------------------------------------------------

const DEFAULT_STATE = {
  profile: {
    name: "Meera Handicrafts",
    handle: "@meerahandicrafts",
    bio: "Handmade jewellery · Ships pan-India",
    slug: "meerahandicrafts",
    avatarEmoji: "🪷",
    accent: "postmark",
  },
  blocks: {
    whatsapp: { enabled: true, number: "919812345678", message: "Hi! I'm writing in from your KrossPost page." },
    instagram: { enabled: true, handle: "meerahandicrafts" },
    call: { enabled: true, number: "919812345678" },
    enquiry: { enabled: true },
    payment: { enabled: false },
    booking: { enabled: false },
  },
  links: [
    { id: "l1", label: "New Diwali collection", url: "https://example.com/diwali", emoji: "⭐", featured: true, visible: true },
    { id: "l2", label: "Download catalogue (PDF)", url: "https://example.com/catalogue.pdf", emoji: "📄", featured: false, visible: true },
    { id: "l3", label: "Latest Instagram post", url: "https://instagram.com", emoji: "🔗", featured: false, visible: true },
  ],
  leads: [],
  analytics: { views: 0, clicks: {} },
};

const ACCENTS = {
  postmark: { name: "Postmark green", val: "#2f5d50", soft: "#dfe9e2" },
  stamp: { name: "Stamp red", val: "#a13d2b", soft: "#f3ddd6" },
  mustard: { name: "Mustard", val: "#b8811f", soft: "#f3e6c8" },
  ink: { name: "Ink black", val: "#2b241d", soft: "#e6e1d6" },
};

// Helper function to get storage key for a specific user
const getStorageKey = (slug) => `kp-app-state-${slug || 'default'}`;

function useDebouncedSave(state, ready, slug) {
  const timer = useRef(null);
  useEffect(() => {
    if (!ready || !slug) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      try {
        await saveToSupabase(slug, state);
      } catch (e) {
        console.error("save failed", e);
      }
    }, 400);
    return () => clearTimeout(timer.current);
  }, [state, ready, slug]);
}

// Save to Supabase
const saveToSupabase = async (slug, state) => {
  try {
    const { error } = await supabase
      .from('kp_storage')
      .upsert(
        { 
          key: getStorageKey(slug), 
          value: JSON.stringify(state),
          updated_at: new Date().toISOString()
        },
        { onConflict: 'key' }
      );
    
    if (error) throw error;
    return true;
  } catch (error) {
    console.error('Error saving to Supabase:', error);
    throw error;
  }
};

// Load from Supabase
const loadFromSupabase = async (slug) => {
  try {
    const { data, error } = await supabase
      .from('kp_storage')
      .select('value')
      .eq('key', getStorageKey(slug))
      .single();
    
    if (error) throw error;
    return data ? JSON.parse(data.value) : null;
  } catch (error) {
    console.error('Error loading from Supabase:', error);
    return null;
  }
};

export default function App() {
  const [state, setState] = useState(DEFAULT_STATE);
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState("page");
  const [toast, setToast] = useState(null);
  const [enquiryOpen, setEnquiryOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState(null); // 'idle' | 'saving' | 'saved' | 'error'
  const viewedRef = useRef(false);

  // Owner-only gate
  const [ownerPin, setOwnerPin] = useState(null);
  const [pinLoaded, setPinLoaded] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [showLock, setShowLock] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        // Try to load from Supabase first
        const savedState = await loadFromSupabase(DEFAULT_STATE.profile.slug);
        if (savedState) {
          setState({ ...DEFAULT_STATE, ...savedState, 
            profile: { ...DEFAULT_STATE.profile, ...savedState.profile },
            blocks: { ...DEFAULT_STATE.blocks, ...savedState.blocks }
          });
        }
      } catch (e) {
        console.error('Failed to load from Supabase:', e);
        // Fallback to localStorage
        try {
          const res = await window.storage.get("kp-app-state", false);
          if (res && res.value) {
            const parsed = JSON.parse(res.value);
            setState({ ...DEFAULT_STATE, ...parsed, 
              profile: { ...DEFAULT_STATE.profile, ...parsed.profile },
              blocks: { ...DEFAULT_STATE.blocks, ...parsed.blocks }
            });
          }
        } catch (e2) {
          // Use defaults
        }
      } finally {
        setReady(true);
      }
      
      try {
        const pinRes = await window.storage.get("kp-owner-pin", false);
        setOwnerPin(pinRes && pinRes.value ? pinRes.value : "");
      } catch (e) {
        setOwnerPin("");
      } finally {
        setPinLoaded(true);
      }
    })();
  }, []);

  // Auto-save when state changes (debounced)
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(async () => {
      if (state.profile.slug) {
        try {
          await saveToSupabase(state.profile.slug, state);
          setSaveStatus('saved');
        } catch (e) {
          setSaveStatus('error');
          console.error('Auto-save failed:', e);
        }
      }
    }, 2000);
    return () => clearTimeout(timer);
  }, [state, ready]);

  // Manual save function
  const handleManualSave = useCallback(async () => {
    if (!state.profile.slug) {
      showToast('Please set a page slug first');
      return;
    }
    
    setIsSaving(true);
    setSaveStatus('saving');
    
    try {
      await saveToSupabase(state.profile.slug, state);
      setSaveStatus('saved');
      showToast('✅ Changes saved successfully!');
    } catch (error) {
      setSaveStatus('error');
      showToast('❌ Failed to save changes. Please try again.');
    } finally {
      setIsSaving(false);
    }
  }, [state]);

  // Force re-sync from database
  const handleRefresh = useCallback(async () => {
    if (!state.profile.slug) {
      showToast('Please set a page slug first');
      return;
    }
    
    try {
      const savedState = await loadFromSupabase(state.profile.slug);
      if (savedState) {
        setState({ ...DEFAULT_STATE, ...savedState,
          profile: { ...DEFAULT_STATE.profile, ...savedState.profile },
          blocks: { ...DEFAULT_STATE.blocks, ...savedState.blocks }
        });
        showToast('✅ Refreshed from database');
        setSaveStatus('saved');
      } else {
        showToast('No saved data found');
      }
    } catch (error) {
      showToast('❌ Failed to refresh');
    }
  }, [state.profile.slug]);

  useEffect(() => {
    if (!unlocked && tab !== "page") setTab("page");
  }, [unlocked, tab]);

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  }, []);

  const registerView = useCallback(() => {
    if (viewedRef.current) return;
    viewedRef.current = true;
    setState((s) => ({ ...s, analytics: { ...s.analytics, views: s.analytics.views + 1 } }));
  }, []);

  const registerClick = useCallback((key) => {
    setState((s) => ({
      ...s,
      analytics: { ...s.analytics, clicks: { ...s.analytics.clicks, [key]: (s.analytics.clicks[key] || 0) + 1 } },
    }));
  }, []);

  const accent = ACCENTS[state.profile.accent] || ACCENTS.postmark;

  const resetAll = async () => {
    if (!confirm("Reset everything back to the sample seller? This clears your edits, leads, and analytics.")) return;
    setState(DEFAULT_STATE);
    try { 
      await saveToSupabase(DEFAULT_STATE.profile.slug, DEFAULT_STATE);
      await window.storage.set("kp-app-state", JSON.stringify(DEFAULT_STATE));
    } catch (e) {}
    showToast("Reset to sample data");
  };

  return (
    <div style={{ "--accent": accent.val, "--accent-soft": accent.soft }} className="kp-root">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Oswald:wght@500;600;700&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap');
        .kp-root{
          --kraft:#e9dab9; --kraft-deep:#c9b48a; --ink:#2b241d;
          --paper:#f8f1de; --paper-white:#fffdf6;
          font-family:'Inter',sans-serif; color:var(--ink);
          background:var(--paper);
          min-height:100%; width:100%;
          padding:20px 16px 40px;
        }
        .kp-mono{ font-family:'JetBrains Mono',monospace; }
        .kp-display{ font-family:'Oswald',sans-serif; text-transform:uppercase; letter-spacing:0.03em; }
        .kp-tab{
          font-family:'JetBrains Mono',monospace; font-size:11px; text-transform:uppercase; letter-spacing:0.06em;
          padding:8px 14px; border:1.5px solid var(--ink); border-radius:3px; background:var(--paper-white);
          cursor:pointer; display:flex; align-items:center; gap:6px; transition:transform .12s ease;
        }
        .kp-tab:hover{ transform:translateY(-1px); }
        .kp-tab.active{ background:var(--accent); color:var(--paper-white); border-color:var(--accent); }
        .kp-card{
          background:var(--paper-white); border:1.5px solid var(--kraft-deep); border-radius:10px;
        }
        .kp-stamp{
          border:2px solid var(--accent); border-radius:50%; color:var(--accent);
          display:flex; align-items:center; justify-content:center; text-align:center;
          font-family:'JetBrains Mono',monospace; letter-spacing:0.05em;
          position:relative;
        }
        .kp-stamp::before{
          content:''; position:absolute; inset:5px; border:1px dashed var(--accent); border-radius:50%;
        }
        .kp-perf{
          position:relative; border:1.5px solid var(--ink); border-radius:8px; background:var(--paper-white);
        }
        .kp-perf::before, .kp-perf::after{
          content:''; position:absolute; width:12px; height:12px; background:var(--paper); border:1.5px solid var(--ink);
          border-radius:50%; top:50%; transform:translateY(-50%);
        }
        .kp-perf::before{ left:-7px; }
        .kp-perf::after{ right:-7px; }
        .kp-action-btn{
          width:100%; display:flex; align-items:center; justify-content:space-between; gap:10px;
          padding:11px 14px; font-size:13px; font-weight:600; cursor:pointer; background:none; border:none;
          color:var(--ink); text-align:left;
        }
        .kp-badge{
          font-family:'JetBrains Mono',monospace; font-size:8.5px; letter-spacing:0.05em;
          border:1px solid var(--accent); color:var(--accent); padding:1px 6px; border-radius:20px; white-space:nowrap;
        }
        .kp-input{
          width:100%; padding:8px 10px; border:1.5px solid var(--kraft-deep); border-radius:6px;
          font-family:'Inter',sans-serif; font-size:13px; background:var(--paper-white); color:var(--ink);
        }
        .kp-input:focus{ outline:2px solid var(--accent); outline-offset:1px; }
        .kp-label{
          font-family:'JetBrains Mono',monospace; font-size:10px; text-transform:uppercase; letter-spacing:0.06em;
          color:#7a6f5c; display:block; margin-bottom:4px;
        }
        .kp-torn{
          border-top:2px dashed var(--kraft-deep);
        }
        .kp-swatch{
          width:26px; height:26px; border-radius:50%; cursor:pointer; border:2px solid transparent;
        }
        .kp-swatch.sel{ border-color:var(--ink); }
        .kp-phone-bezel{
          border:2.5px solid var(--ink); border-radius:30px; padding:10px;
          background:var(--paper-white); width:300px;
        }
        .kp-phone-notch{
          width:60px; height:5px; background:var(--ink); border-radius:4px; margin:0 auto 8px;
        }
        .kp-phone-screen{
          border:1px solid var(--kraft-deep); border-radius:18px; padding:18px 14px 16px; min-height:480px;
        }
        .kp-save-btn {
          background: var(--accent);
          color: var(--paper-white);
          border: none;
          border-radius: 6px;
          padding: 10px 20px;
          font-weight: 600;
          font-size: 13px;
          cursor: pointer;
          display: flex;
          align-items: center;
          gap: 8px;
          transition: all 0.2s ease;
          font-family: 'JetBrains Mono', monospace;
        }
        .kp-save-btn:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(0,0,0,0.1);
        }
        .kp-save-btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }
        .kp-save-status {
          font-family: 'JetBrains Mono', monospace;
          font-size: 11px;
          padding: 4px 12px;
          border-radius: 4px;
          display: inline-flex;
          align-items: center;
          gap: 6px;
        }
        .kp-save-status.saved {
          background: #e6f4ea;
          color: #1e7e34;
        }
        .kp-save-status.error {
          background: #fce8e6;
          color: #c62828;
        }
        .kp-save-status.saving {
          background: #e3f2fd;
          color: #0d47a1;
        }
        @media (max-width:480px){
          .kp-root{ padding:14px 10px 28px; }
          .kp-page-outer{ display:block; }
          .kp-phone-bezel{
            border:none; border-radius:0; padding:0; width:100%; background:transparent;
          }
          .kp-phone-notch{ display:none; }
          .kp-phone-screen{
            border:none; border-radius:0; min-height:calc(100vh - 40px); padding:8px 4px 24px;
          }
        }
        @media (prefers-reduced-motion: reduce){ .kp-tab{ transition:none; } }
      `}</style>

      {/* Header */}
      {unlocked && (
        <div className="max-w-5xl mx-auto mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Package size={20} style={{ color: "var(--accent)" }} />
              <h1 className="kp-display" style={{ fontSize: 22, fontWeight: 700 }}>KrossPost</h1>
            </div>
            <p className="kp-mono" style={{ fontSize: 11, color: "#7a6f5c" }}>
              krosspost.ai/{state.profile.slug || "yourname"} · owner view
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button className={`kp-tab ${tab === "page" ? "active" : ""}`} onClick={() => setTab("page")}>
              <Smartphone size={13} /> Bio page
            </button>
            <button className={`kp-tab ${tab === "editor" ? "active" : ""}`} onClick={() => setTab("editor")}>
              <Settings2 size={13} /> Editor
            </button>
            <button className={`kp-tab ${tab === "dashboard" ? "active" : ""}`} onClick={() => setTab("dashboard")}>
              <BarChart3 size={13} /> Dashboard
            </button>
            <button className="kp-tab" onClick={() => { setUnlocked(false); setTab("page"); }}>
              <Unlock size={13} /> Lock
            </button>
          </div>
        </div>
      )}

      <div className="max-w-5xl mx-auto">
        {tab === "page" && (
          <PublicPage
            state={state}
            accent={accent}
            onView={registerView}
            onClick={registerClick}
            openEnquiry={() => setEnquiryOpen(true)}
            toast={showToast}
          />
        )}
        {tab === "editor" && unlocked && (
          <Editor 
            state={state} 
            setState={setState} 
            accent={accent} 
            onReset={resetAll}
            onSave={handleManualSave}
            isSaving={isSaving}
            saveStatus={saveStatus}
            onRefresh={handleRefresh}
          />
        )}
        {tab === "dashboard" && unlocked && <Dashboard state={state} accent={accent} />}
      </div>

      {!unlocked && (
        <div className="max-w-5xl mx-auto" style={{ textAlign: "center", marginTop: 28 }}>
          <button
            onClick={() => setShowLock(true)}
            className="kp-mono"
            style={{ fontSize: 10.5, color: "#b4a988", background: "none", border: "none", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 5 }}
          >
            <Lock size={11} /> Manage this page
          </button>
        </div>
      )}

      {showLock && (
        <LockModal
          hasPin={!!ownerPin}
          onClose={() => setShowLock(false)}
          onSetPin={async (pin) => {
            setOwnerPin(pin);
            try { await window.storage.set("kp-owner-pin", pin); } catch (e) {}
            setUnlocked(true);
            setShowLock(false);
            showToast("Owner PIN set — keep it to yourself");
          }}
          onSubmitPin={(pin) => {
            if (pin === ownerPin) {
              setUnlocked(true);
              setShowLock(false);
              showToast("Owner tools unlocked");
              return true;
            }
            return false;
          }}
          accent={accent}
        />
      )}

      {enquiryOpen && (
        <EnquiryModal
          onClose={() => setEnquiryOpen(false)}
          onSubmit={(lead) => {
            const id = "lead-" + Date.now();
            const entry = { id, ...lead, status: "submitted", ts: Date.now() };
            setState((s) => ({ ...s, leads: [entry, ...s.leads] }));
            registerClick("enquiry");
            setEnquiryOpen(false);
            showToast("Enquiry sent — stored in your lead inbox");
            setTimeout(() => setState((s) => ({ ...s, leads: s.leads.map((l) => (l.id === id ? { ...l, status: "stored" } : l)) })), 500);
            setTimeout(() => setState((s) => ({ ...s, leads: s.leads.map((l) => (l.id === id ? { ...l, status: "synced" } : l)) })), 1800);
            setTimeout(() => {
              setState((s) => ({ ...s, leads: s.leads.map((l) => (l.id === id ? { ...l, status: "nudged" } : l)) }));
              showToast("Auto WhatsApp follow-up nudge sent to " + lead.name);
            }, 3200);
          }}
          accent={accent}
        />
      )}

      {toast && (
        <div style={{ position: "fixed", bottom: 20, left: "50%", transform: "translateX(-50%)", zIndex: 50 }}
          className="kp-card kp-mono" >
          <div style={{ padding: "10px 16px", fontSize: 12, borderLeft: `4px solid var(--accent)` }}>{toast}</div>
        </div>
      )}
    </div>
  );
}

/* ---------------- PUBLIC BIO PAGE ---------------- */
function PublicPage({ state, accent, onView, onClick, openEnquiry, toast }) {
  useEffect(() => { onView(); }, [onView]);
  const { profile, blocks, links } = state;

  const visibleLinks = links.filter((l) => l.visible);
  const featured = visibleLinks.filter((l) => l.featured);
  const plain = visibleLinks.filter((l) => !l.featured);

  const openWhatsapp = () => {
    onClick("whatsapp");
    window.open(`https://wa.me/${blocks.whatsapp.number}?text=${encodeURIComponent(blocks.whatsapp.message || "")}`, "_blank");
  };
  const openInstagram = () => {
    onClick("instagram");
    window.open(`https://instagram.com/${blocks.instagram.handle}`, "_blank");
  };
  const openCall = () => {
    onClick("call");
    window.open(`tel:${blocks.call.number}`, "_blank");
  };
  const openLink = (l) => {
    onClick("link:" + l.id);
    window.open(l.url, "_blank");
  };

  return (
    <div className="flex justify-center kp-page-outer">
      <div className="mx-auto kp-phone-bezel">
        <div className="kp-phone-notch" />
        <div className="kp-phone-screen">
          <div className="text-center mb-3">
            <div className="kp-stamp mx-auto" style={{ width: 60, height: 60, fontSize: 24, marginBottom: 8 }}>
                {profile.avatarEmoji}
              </div>
              <p style={{ fontWeight: 600, fontSize: 14, margin: "0 0 2px" }}>{profile.handle || "@" + (profile.slug || "seller")}</p>
              <p style={{ fontSize: 11, color: "#7a6f5c", margin: "0 0 12px" }}>{profile.bio}</p>
            </div>

            <div className="flex flex-col gap-2">
              {blocks.whatsapp.enabled && (
                <div className="kp-perf">
                  <button className="kp-action-btn" onClick={openWhatsapp}>
                    <span className="flex items-center gap-2"><MessageCircle size={15} /> Chat on WhatsApp</span>
                    <ExternalLink size={12} color="#999" />
                  </button>
                </div>
              )}
              {blocks.instagram.enabled && (
                <div className="kp-perf">
                  <button className="kp-action-btn" onClick={openInstagram}>
                    <span className="flex items-center gap-2"><Send size={15} /> DM on Instagram</span>
                    <ExternalLink size={12} color="#999" />
                  </button>
                </div>
              )}
              <div className="flex gap-2">
                {blocks.call.enabled && (
                  <div className="kp-perf flex-1">
                    <button className="kp-action-btn" style={{ justifyContent: "center" }} onClick={openCall}>
                      <Phone size={14} /> Call
                    </button>
                  </div>
                )}
                {blocks.enquiry.enabled && (
                  <div className="kp-perf flex-1">
                    <button className="kp-action-btn" style={{ justifyContent: "center" }} onClick={openEnquiry}>
                      <ClipboardList size={14} /> Enquire
                    </button>
                  </div>
                )}
              </div>

              {featured.map((l) => (
                <button key={l.id} onClick={() => openLink(l)} className="kp-perf kp-action-btn" style={{ background: "var(--accent-soft)", borderColor: "var(--accent)" }}>
                  <span className="flex items-center gap-2">{l.emoji} {l.label}</span>
                  <Star size={12} style={{ color: "var(--accent)" }} />
                </button>
              ))}
              {plain.map((l) => (
                <button key={l.id} onClick={() => openLink(l)} className="kp-perf kp-action-btn">
                  <span className="flex items-center gap-2">{l.emoji} {l.label}</span>
                  <ExternalLink size={12} color="#999" />
                </button>
              ))}
            </div>

            <div className="flex justify-between items-center mt-4 pt-3 kp-torn">
              <span className="kp-mono" style={{ fontSize: 9, color: "#999" }}>krosspost.ai/{profile.slug}</span>
              <QrCode size={16} color="#999" />
            </div>
        </div>
      </div>
    </div>
  );
}

function EnquiryModal({ onClose, onSubmit, accent }) {
  const [form, setForm] = useState({ name: "", phone: "", message: "" });
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(43,36,29,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 60, padding: 16 }}>
      <div className="kp-card" style={{ width: 360, padding: 20, position: "relative" }}>
        <button onClick={onClose} style={{ position: "absolute", top: 12, right: 12, background: "none", border: "none", cursor: "pointer" }}>
          <X size={18} />
        </button>
        <h3 className="kp-display" style={{ fontSize: 15, marginBottom: 4 }}>Send an enquiry</h3>
        <p style={{ fontSize: 12, color: "#7a6f5c", marginBottom: 14 }}>The seller gets this instantly in their lead inbox.</p>
        <div className="flex flex-col gap-3">
          <div>
            <label className="kp-label">Your name</label>
            <input className="kp-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Priya Shah" />
          </div>
          <div>
            <label className="kp-label">Phone</label>
            <input className="kp-input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="e.g. 98765 43210" />
          </div>
          <div>
            <label className="kp-label">Message</label>
            <textarea className="kp-input" rows={3} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} placeholder="What are you looking for?" />
          </div>
          <button
            disabled={!form.name || !form.phone}
            onClick={() => onSubmit(form)}
            style={{ background: "var(--accent)", color: "var(--paper-white)", border: "none", borderRadius: 6, padding: "10px 14px", fontWeight: 600, fontSize: 13, cursor: form.name && form.phone ? "pointer" : "not-allowed", opacity: form.name && form.phone ? 1 : 0.5 }}
          >
            Send enquiry
          </button>
        </div>
      </div>
    </div>
  );
}

function LockModal({ hasPin, onClose, onSetPin, onSubmitPin, accent }) {
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = () => {
    if (!hasPin) {
      if (pin.length < 4) return setError("Use at least 4 digits.");
      if (pin !== confirmPin) return setError("PINs don't match.");
      onSetPin(pin);
    } else {
      const ok = onSubmitPin(pin);
      if (!ok) setError("Wrong PIN — try again.");
    }
  };

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(43,36,29,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 60, padding: 16 }}>
      <div className="kp-card" style={{ width: 320, padding: 20, position: "relative" }}>
        <button onClick={onClose} style={{ position: "absolute", top: 12, right: 12, background: "none", border: "none", cursor: "pointer" }}>
          <X size={18} />
        </button>
        <div className="flex items-center gap-2 mb-2">
          <Lock size={16} style={{ color: "var(--accent)" }} />
          <h3 className="kp-display" style={{ fontSize: 15, margin: 0 }}>{hasPin ? "Owner tools" : "Set up owner tools"}</h3>
        </div>
        <p style={{ fontSize: 12, color: "#7a6f5c", marginBottom: 14 }}>
          {hasPin
            ? "Enter your PIN to reach the Editor and Dashboard. Anyone who just clicks your bio link only ever sees the public page."
            : "Choose a PIN now. From then on, only someone who knows it can reach the Editor and Dashboard — everyone else lands on the public bio page."}
        </p>
        <div className="flex flex-col gap-3">
          <div>
            <label className="kp-label">{hasPin ? "PIN" : "Choose a PIN (4+ digits)"}</label>
            <input className="kp-input" type="password" inputMode="numeric" value={pin} onChange={(e) => { setPin(e.target.value); setError(""); }}
              onKeyDown={(e) => { if (e.key === "Enter" && hasPin) handleSubmit(); }} />
          </div>
          {!hasPin && (
            <div>
              <label className="kp-label">Confirm PIN</label>
              <input className="kp-input" type="password" inputMode="numeric" value={confirmPin} onChange={(e) => { setConfirmPin(e.target.value); setError(""); }} />
            </div>
          )}
          {error && <p style={{ fontSize: 12, color: "#a13d2b", margin: 0 }}>{error}</p>}
          <button
            onClick={handleSubmit}
            style={{ background: "var(--accent)", color: "var(--paper-white)", border: "none", borderRadius: 6, padding: "10px 14px", fontWeight: 600, fontSize: 13, cursor: "pointer" }}
          >
            {hasPin ? "Unlock" : "Set PIN & unlock"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------------- EDITOR ---------------- */
function Editor({ state, setState, accent, onReset, onSave, isSaving, saveStatus, onRefresh }) {
  const { profile, blocks, links } = state;

  const updateProfile = (patch) => setState((s) => ({ ...s, profile: { ...s.profile, ...patch } }));
  const updateBlock = (key, patch) => setState((s) => ({ ...s, blocks: { ...s.blocks, [key]: { ...s.blocks[key], ...patch } } }));

  const addLink = () => setState((s) => ({ ...s, links: [...s.links, { id: "l" + Date.now(), label: "New link", url: "https://", emoji: "🔗", featured: false, visible: true }] }));
  const removeLink = (id) => setState((s) => ({ ...s, links: s.links.filter((l) => l.id !== id) }));
  const updateLink = (id, patch) => setState((s) => ({ ...s, links: s.links.map((l) => (l.id === id ? { ...l, ...patch } : l)) }));
  const moveLink = (id, dir) => setState((s) => {
    const idx = s.links.findIndex((l) => l.id === id);
    const newIdx = idx + dir;
    if (newIdx < 0 || newIdx >= s.links.length) return s;
    const arr = [...s.links];
    [arr[idx], arr[newIdx]] = [arr[newIdx], arr[idx]];
    return { ...s, links: arr };
  });

  const getSaveStatusText = () => {
    switch(saveStatus) {
      case 'saving': return 'Saving...';
      case 'saved': return '✓ Saved';
      case 'error': return '✗ Error saving';
      default: return 'Auto-save enabled';
    }
  };

  const getSaveStatusClass = () => {
    switch(saveStatus) {
      case 'saving': return 'saving';
      case 'saved': return 'saved';
      case 'error': return 'error';
      default: return '';
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Save Bar */}
      <div className="kp-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button 
            onClick={onSave} 
            disabled={isSaving}
            className="kp-save-btn"
          >
            <Save size={16} />
            {isSaving ? 'Saving...' : 'Save Changes'}
          </button>
          <button 
            onClick={onRefresh}
            className="kp-save-btn"
            style={{ background: 'var(--kraft-deep)', padding: '10px 16px' }}
            title="Refresh from database"
          >
            <RefreshCw size={16} />
          </button>
        </div>
        <div className={`kp-save-status ${getSaveStatusClass()}`}>
          {saveStatus === 'saving' && <RefreshCw size={12} className="animate-spin" />}
          {saveStatus === 'saved' && <CheckCircle2 size={12} />}
          {saveStatus === 'error' && <X size={12} />}
          {getSaveStatusText()}
        </div>
      </div>

      <div className="kp-card p-5">
        <h3 className="kp-display" style={{ fontSize: 15, marginBottom: 12 }}>Profile</h3>
        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <label className="kp-label">Display name</label>
            <input className="kp-input" value={profile.name} onChange={(e) => updateProfile({ name: e.target.value })} />
          </div>
          <div>
            <label className="kp-label">Handle shown on page</label>
            <input className="kp-input" value={profile.handle} onChange={(e) => updateProfile({ handle: e.target.value })} />
          </div>
          <div>
            <label className="kp-label">Bio (one line)</label>
            <input className="kp-input" value={profile.bio} onChange={(e) => updateProfile({ bio: e.target.value })} />
          </div>
          <div>
            <label className="kp-label">Page slug — krosspost.ai/…</label>
            <input className="kp-input" value={profile.slug} onChange={(e) => updateProfile({ slug: e.target.value.replace(/\s+/g, "").toLowerCase() })} />
          </div>
          <div>
            <label className="kp-label">Avatar emoji</label>
            <input className="kp-input" value={profile.avatarEmoji} onChange={(e) => updateProfile({ avatarEmoji: e.target.value })} maxLength={2} />
          </div>
          <div>
            <label className="kp-label">Theme accent</label>
            <div className="flex gap-2 mt-1">
              {Object.entries(ACCENTS).map(([key, a]) => (
                <button key={key} title={a.name} onClick={() => updateProfile({ accent: key })}
                  className={`kp-swatch ${profile.accent === key ? "sel" : ""}`} style={{ background: a.val }} />
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="kp-card p-5">
        <h3 className="kp-display" style={{ fontSize: 15, marginBottom: 12 }}>Action blocks</h3>
        <div className="flex flex-col gap-3">
          <BlockRow label="WhatsApp chat" icon={<MessageCircle size={15} />} enabled={blocks.whatsapp.enabled}
            onToggle={(v) => updateBlock("whatsapp", { enabled: v })}>
            <div className="grid md:grid-cols-2 gap-3 mt-2">
              <div><label className="kp-label">WhatsApp number (with country code)</label>
                <input className="kp-input" value={blocks.whatsapp.number} onChange={(e) => updateBlock("whatsapp", { number: e.target.value })} /></div>
              <div><label className="kp-label">Pre-filled message</label>
                <input className="kp-input" value={blocks.whatsapp.message} onChange={(e) => updateBlock("whatsapp", { message: e.target.value })} /></div>
            </div>
          </BlockRow>
          <BlockRow label="Instagram DM" icon={<Send size={15} />} enabled={blocks.instagram.enabled}
            onToggle={(v) => updateBlock("instagram", { enabled: v })}>
            <div className="mt-2"><label className="kp-label">Instagram handle</label>
              <input className="kp-input" value={blocks.instagram.handle} onChange={(e) => updateBlock("instagram", { handle: e.target.value })} /></div>
          </BlockRow>
          <BlockRow label="Call now" icon={<Phone size={15} />} enabled={blocks.call.enabled}
            onToggle={(v) => updateBlock("call", { enabled: v })}>
            <div className="mt-2"><label className="kp-label">Phone number</label>
              <input className="kp-input" value={blocks.call.number} onChange={(e) => updateBlock("call", { number: e.target.value })} /></div>
          </BlockRow>
          <BlockRow label="Enquiry form" icon={<ClipboardList size={15} />} enabled={blocks.enquiry.enabled}
            onToggle={(v) => updateBlock("enquiry", { enabled: v })}>
            <p style={{ fontSize: 12, color: "#7a6f5c", marginTop: 4 }}>Captures name, phone, and message — flows into your lead inbox on the Dashboard.</p>
          </BlockRow>
          <BlockRow label="Pay / Book advance" icon={<FileText size={15} />} enabled={blocks.payment.enabled}
            onToggle={(v) => updateBlock("payment", { enabled: v })} phase2>
            <p style={{ fontSize: 12, color: "#7a6f5c", marginTop: 4 }}>Phase 2 — needs a payment provider connected first.</p>
          </BlockRow>
          <BlockRow label="Book a slot" icon={<FileText size={15} />} enabled={blocks.booking.enabled}
            onToggle={(v) => updateBlock("booking", { enabled: v })} phase2>
            <p style={{ fontSize: 12, color: "#7a6f5c", marginTop: 4 }}>Phase 2 — needs a booking/calendar integration first.</p>
          </BlockRow>
        </div>
      </div>

      <div className="kp-card p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="kp-display" style={{ fontSize: 15 }}>Links</h3>
          <button onClick={addLink} className="kp-mono flex items-center gap-1" style={{ fontSize: 11, color: "var(--accent)", fontWeight: 600, background: "none", border: "none", cursor: "pointer" }}>
            <Plus size={13} /> Add link
          </button>
        </div>
        <div className="flex flex-col gap-2">
          {links.map((l, i) => (
            <div key={l.id} className="kp-perf p-3 flex items-center gap-2 flex-wrap">
              <input className="kp-input" style={{ width: 40, textAlign: "center", padding: "8px 4px" }} value={l.emoji} onChange={(e) => updateLink(l.id, { emoji: e.target.value })} />
              <input className="kp-input" style={{ flex: "1 1 140px" }} value={l.label} onChange={(e) => updateLink(l.id, { label: e.target.value })} placeholder="Label" />
              <input className="kp-input" style={{ flex: "2 1 200px" }} value={l.url} onChange={(e) => updateLink(l.id, { url: e.target.value })} placeholder="https://" />
              <button title="Featured" onClick={() => updateLink(l.id, { featured: !l.featured })} style={{ background: "none", border: "none", cursor: "pointer" }}>
                <Star size={16} style={{ color: l.featured ? "var(--accent)" : "#c9c0aa" }} fill={l.featured ? "var(--accent)" : "none"} />
              </button>
              <button title={l.visible ? "Visible — click to hide" : "Hidden — click to show"} onClick={() => updateLink(l.id, { visible: !l.visible })} style={{ background: "none", border: "none", cursor: "pointer" }}>
                {l.visible ? <Eye size={16} color="#7a6f5c" /> : <EyeOff size={16} color="#c9c0aa" />}
              </button>
              <button onClick={() => moveLink(l.id, -1)} disabled={i === 0} style={{ background: "none", border: "none", cursor: i === 0 ? "not-allowed" : "pointer", opacity: i === 0 ? 0.3 : 1 }}><ArrowUp size={15} /></button>
              <button onClick={() => moveLink(l.id, 1)} disabled={i === links.length - 1} style={{ background: "none", border: "none", cursor: i === links.length - 1 ? "not-allowed" : "pointer", opacity: i === links.length - 1 ? 0.3 : 1 }}><ArrowDown size={15} /></button>
              <button onClick={() => removeLink(l.id)} style={{ background: "none", border: "none", cursor: "pointer" }}><Trash2 size={15} color="#a13d2b" /></button>
            </div>
          ))}
          {links.length === 0 && <p style={{ fontSize: 12, color: "#7a6f5c" }}>No links yet — add one above.</p>}
        </div>
      </div>

      <button onClick={onReset} className="kp-mono flex items-center gap-2 self-start" style={{ fontSize: 11, color: "#7a6f5c", background: "none", border: "1px dashed var(--kraft-deep)", borderRadius: 6, padding: "8px 12px", cursor: "pointer" }}>
        <RotateCcw size={13} /> Reset to sample data
      </button>
    </div>
  );
}

function BlockRow({ label, icon, enabled, onToggle, children, phase2 }) {
  return (
    <div className="kp-perf p-3">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-2" style={{ fontSize: 13, fontWeight: 600 }}>{icon} {label} {phase2 && <span className="kp-badge" style={{ borderStyle: "dashed" }}>Phase 2</span>}</span>
        <label style={{ display: "inline-flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
          <input type="checkbox" checked={enabled} onChange={(e) => onToggle(e.target.checked)} />
          <span className="kp-mono" style={{ fontSize: 10, color: "#7a6f5c" }}>{enabled ? "ON" : "OFF"}</span>
        </label>
      </div>
      {enabled && children}
    </div>
  );
}

/* ---------------- DASHBOARD ---------------- */
function Dashboard({ state, accent }) {
  const { analytics, leads } = state;
  const totalClicks = Object.values(analytics.clicks || {}).reduce((a, b) => a + b, 0);
  const ctr = analytics.views > 0 ? ((totalClicks / analytics.views) * 100).toFixed(1) : "0.0";
  const topBlockEntry = Object.entries(analytics.clicks || {}).sort((a, b) => b[1] - a[1])[0];
  const topBlock = topBlockEntry ? labelForKey(topBlockEntry[0]) : "—";

  const STEPS = [
    { key: "submitted", label: "Submitted" },
    { key: "stored", label: "Stored" },
    { key: "synced", label: "Synced" },
    { key: "nudged", label: "Nudge sent" },
  ];
  const stepIndex = (status) => STEPS.findIndex((s) => s.key === status);

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Stat n={analytics.views} l="page views" />
        <Stat n={totalClicks} l="total clicks" />
        <Stat n={ctr + "%"} l="CTR" />
        <Stat n={topBlock} l="top block" small />
      </div>

      <div className="kp-card p-5">
        <h3 className="kp-display" style={{ fontSize: 15, marginBottom: 4 }}>Lead flow</h3>
        <p style={{ fontSize: 12, color: "#7a6f5c", marginBottom: 14 }}>Visitor submits enquiry → stored in lead inbox → synced to sheet/CRM → auto WhatsApp follow-up nudge.</p>

        {leads.length === 0 && (
          <p style={{ fontSize: 12.5, color: "#7a6f5c" }}>No enquiries yet — go to the Bio page tab and tap "Enquire" to see a lead move through the pipeline.</p>
        )}

        <div className="flex flex-col gap-3">
          {leads.map((lead) => {
            const idx = stepIndex(lead.status);
            return (
              <div key={lead.id} className="kp-perf p-3">
                <div className="flex justify-between items-start flex-wrap gap-2">
                  <div>
                    <p style={{ fontWeight: 600, fontSize: 13, margin: 0 }}>{lead.name} <span className="kp-mono" style={{ fontSize: 11, color: "#7a6f5c", fontWeight: 400 }}>· {lead.phone}</span></p>
                    <p style={{ fontSize: 12, color: "#4a4136", margin: "2px 0 0" }}>{lead.message || <em>No message</em>}</p>
                  </div>
                  <span className="kp-mono" style={{ fontSize: 10, color: "#999" }}>{new Date(lead.ts).toLocaleTimeString()}</span>
                </div>
                <div className="flex items-center gap-1 mt-3">
                  {STEPS.map((s, i) => (
                    <div key={s.key} className="flex items-center gap-1" style={{ flex: 1 }}>
                      <div className="flex items-center gap-1.5" style={{ flex: 1 }}>
                        {i <= idx ? <CheckCircle2 size={14} style={{ color: "var(--accent)" }} /> : <Circle size={14} color="#c9c0aa" />}
                        <span className="kp-mono" style={{ fontSize: 9.5, color: i <= idx ? "var(--accent)" : "#c9c0aa" }}>{s.label}</span>
                      </div>
                      {i < STEPS.length - 1 && <div style={{ flex: 1, height: 1.5, background: i < idx ? "var(--accent)" : "#e4dcc4" }} />}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function labelForKey(key) {
  if (key === "whatsapp") return "WhatsApp";
  if (key === "instagram") return "Instagram DM";
  if (key === "call") return "Call";
  if (key === "enquiry") return "Enquiry form";
  if (key.startsWith("link:")) return "A link block";
  return key;
}

function Stat({ n, l, small }) {
  return (
    <div className="kp-card p-3">
      <span className="kp-mono" style={{ fontSize: small ? 13 : 18, display: "block", marginBottom: 2, fontWeight: 600 }}>{n}</span>
      <span style={{ fontSize: 11, color: "#7a6f5c" }}>{l}</span>
    </div>
  );
}