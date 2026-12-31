import { useEffect, useRef, useState } from "react";
import { adminFetch } from "./adminFetch";
import Seo from "./SiteSeo";
import "./styles/newsletterAdmin.css";
import NewsletterDelivery from "./NewsletterDelivery";

const endpoint = "/api/admin/newsletters";
const unique = values => [...new Set(values)];
const json = (method, data) => ({ method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });

async function request(path, options) {
  const response = await adminFetch(endpoint + path, options);
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    const reason = data?.detail;
    throw new Error(typeof reason === "string" ? reason : reason?.[0]?.msg || "Could not load newsletter data. Please retry.");
  }
  return data;
}

function Preview({ id, settings }) {
  const frame = useRef(null);
  const scroll = useRef(0);
  const lastPick = useRef(settings.pick);
  const [mobile, setMobile] = useState(false);
  const [preview, setPreview] = useState({});
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    const timer = setTimeout(async () => {
      try {
        const result = await request("/" + id + "/preview", { ...json("POST", settings), signal });
        if (!signal.aborted) {
          scroll.current = frame.current?.contentWindow?.scrollY || 0;
          setPreview({ html: result.html, settings });
        }
      } catch (err) {
        if (!signal.aborted) setPreview({ error: err.message, settings });
      }
    }, 270);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [id, settings, retry]);

  const busy = settings !== preview.settings;
  return <section className="nl-preview" aria-label="Newsletter preview">
    <div className="nl-line">
      <strong>{busy ? "Updating…" : "Live preview"}</strong>
      <div className="nl-tabs">
        {["Desktop", "Mobile"].map((mode, i) => <button key={mode} aria-pressed={mobile === !!i}
          onClick={() => setMobile(!!i)}>{mode}</button>)}
      </div>
    </div>
    <div className="nl-inbox"><b>{settings.subject || "No subject"}</b>
      <span>{settings.preheader || settings.headline}</span></div>
    {preview.error && <p role="alert">{preview.error} <button onClick={() => setRetry(retry+1)}>Retry</button></p>}
    {preview.html && <iframe ref={frame} title="Email preview" sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
      onLoad={e => {
        const win = e.currentTarget.contentWindow;
        const section = win.document.getElementById("newsletter-spotlight");
        if (section && lastPick.current !== preview.settings.pick) {
          win.scrollTo(0, section.getBoundingClientRect().top + win.scrollY - 36);
        } else win.scrollTo(0, scroll.current);
        lastPick.current = preview.settings.pick;
      }}
      style={{ maxWidth: mobile ? 390 : 680 }} srcDoc={preview.html.replace("<head>", '<head><base target="_blank">')} />}
  </section>;
}

function Spotlights({ picks, value, select }) {
  const [filter, setFilter] = useState("");
  const [group, setGroup] = useState("");
  const options = picks.filter(p => (!group || group === p.label) &&
    (p.rider + " " + p.category).toLowerCase().includes(filter.trim().toLowerCase()));
  const chosen = picks.find(p => p.key === value);
  return <>
    <p className="nl-info">{chosen ? "Selected · " + chosen.rider + " / " + chosen.category : "Choose a spotlight"}</p>
    <div className="nl-filters">
      <input aria-label="Search spotlight options" type="search" placeholder="Rider or category" value={filter}
        onChange={e => setFilter(e.target.value)} />
      <select aria-label="Filter class" value={group} onChange={e => setGroup(e.target.value)}>
        <option value="">Both classes</option><option>450</option><option>250</option>
      </select>
    </div>
    <div className="nl-options">
      {options.map(p => <button key={p.key} aria-pressed={p.key === value} onClick={() => select(p.key)}>
        <small>{p.category} · {p.label} {p.session}</small>
        <strong>{p.rider}{p.key === value && " ✓"}</strong>
        <span>{p.detail}</span></button>)}
      {!options.length && <p>No matching spotlights.</p>}
    </div>
  </>;
}

function Composer({ doc, value, change, panel, setPanel, busy }) {
  function field(key, label, rows, maxLength, placeholder) {
    const Input = rows ? "textarea" : "input";
    return <label className="nl-field">{label}
      <Input value={value[key]} rows={rows || undefined} maxLength={maxLength} placeholder={placeholder}
        onChange={e => change({ [key]: e.target.value })} />
    </label>;
  }
  return <>
    <div className="nl-tabs">
      {["Copy", "Spotlight", "Sections", "Resend"].map(name =>
        <button key={name} disabled={!!busy} aria-pressed={name === panel} onClick={() => setPanel(name)}>{name}</button>)}
    </div>
    {panel === "Copy" && <>
      {field("subject", "Subject", 0, 250)}
      {field("preheader", "Inbox preview text", 0, 250, "Automatic from headline and race")}
      {field("intro", "Introduction (optional)", 2, 3000, "A note to readers")}
      <div className="nl-line"><strong>Race recap</strong>
        {doc.recap ? <a href={doc.recap} target="_blank" rel="noreferrer">Published article ↗</a> : <small>No published excerpts</small>}
      </div>
      {!value.show_recap && <p className="nl-info">Recap hidden in Sections.</p>}
      {field("headline", "Headline", 2, 300)}
      {field("quote450", "450 excerpt", 4, 5000)}
      {field("quote250", "250 excerpt", 4, 5000)}
      <small>Edits apply only to this newsletter.</small>
    </>}
    {panel === "Spotlight" && <>
      {!value.show_spotlight && <p>Choosing a rider will show the spotlight.</p>}
      <Spotlights picks={doc.picks} value={value.pick} select={pick => change({ pick, show_spotlight:true })} />
    </>}
    {panel === "Sections" && <>
      {Object.entries({results:"Podium results",recap:"Recap and headline",charts:"Laps led charts",spotlight:"Rider spotlight",grid:"Smxmuse Grids"}).map(([key,label]) =>
        <label key={key} className="nl-toggle">{label}
          <input type="checkbox" checked={value["show_"+key]}
            disabled={(key === "charts" && !value.show_recap) || (key === "spotlight" && !doc.picks.length)}
            onChange={e => change({ ["show_"+key]: e.target.checked })} />
        </label>)}
      <p className="nl-info">Laps led charts appear inside the recap.</p>
      {doc.warnings.map(w => <p key={w}>{w}</p>)}
    </>}
  </>;
}

export default function NewsletterAdmin() {
  const [races, setRaces] = useState([]);
  const [id, setId] = useState(null);
  const [doc, setDoc] = useState(null);
  const [value, setValue] = useState(null);
  const [panel, setPanel] = useState("Copy");
  const [saving, setSaving] = useState(false);
  const [deliveryBusy, setDeliveryBusy] = useState("");
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const dirty = !!doc && JSON.stringify(value) !== JSON.stringify(doc.settings);
  const race = races.find(r => r.id === id);
  const drafts = races.filter(r => r.updated).sort((a,b) => b.updated.localeCompare(a.updated));

  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    async function load() {
      try {
        if (id === null) {
          const list = await request("", {signal});
          if (!list.length) throw new Error("No races with results available.");
          if (!signal.aborted) {
            setRaces(list);
            setId(list[0].id);
          }
        } else {
          const result = await request("/" + id, {signal});
          if (!signal.aborted) {
            setDoc(result);
            setValue(result.settings);
          }
        }
      } catch (err) {
        if (!signal.aborted) setError(err.message);
      }
    }
    load();
    return () => controller.abort();
  }, [id,reload]);

  useEffect(() => {
    if (!dirty) return;
    function warn(e) { e.preventDefault(); e.returnValue = ""; }
    function guard(e) {
      if (e.target.closest("a[href]:not([target='_blank'])") && !window.confirm("Leave without saving your newsletter edits?")) {
        e.preventDefault();
        e.stopPropagation();
      }
    }
    window.addEventListener("beforeunload", warn);
    document.addEventListener("click", guard, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("click", guard, true);
    };
  }, [dirty]);

  function open(next) {
    if (dirty && !window.confirm("Discard unsaved edits and open another draft?")) return;
    setDoc(null);
    setValue(null);
    setPanel("Copy");
    setError("");
    setId(next);
    setReload(n => n+1);
  }

  async function save() {
    setSaving(true);
    setError("");
    try {
      const result = await request("/"+id, json("PUT", {revision:doc.revision, settings:value}));
      setDoc({...doc, settings:value, revision:result.revision});
      setRaces(list => list.map(r => r.id === id ? {...r, updated:new Date().toISOString()} : r));
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  }

  return <main className="nl">
    <Seo title="Newsletter editor" path="/admin/newsletter" robots="noindex,nofollow" description="Edit weekly race newsletters" />
    <div className="nl-line">
      <div><small>SMXMUSE WEEKLY</small><h1>Newsletter editor</h1></div>
      <div className="nl-actions">
        <span role="status">{saving ? "Saving…" : dirty ? "Unsaved edits" : doc?.revision ? "Saved" : doc ? "New draft" : ""}</span>
        <button className="nl-save" disabled={!doc || saving || !!deliveryBusy || (!dirty && !!doc.revision)} onClick={save}>Save draft</button>
      </div>
    </div>
    {race && <fieldset disabled={saving || !!deliveryBusy} className="nl-selectors">
      <label>Season<select value={race.season} onChange={e => open(races.find(r => r.season === +e.target.value && r.sport === race.sport)?.id ?? races.find(r => r.season === +e.target.value).id)}>
        {unique(races.map(r=>r.season)).map(y=><option key={y}>{y}</option>)}</select></label>
      <label>Series<select value={race.sport} onChange={e=>open(races.find(r=>r.season===race.season && r.sport===e.target.value).id)}>
        {unique(races.filter(r=>r.season===race.season).map(r=>r.sport)).map(s=><option key={s}>{s}</option>)}</select></label>
      <label>Round<select value={id} onChange={e=>open(+e.target.value)}>
        {races.filter(r=>r.season===race.season && r.sport===race.sport).map(r=>
          <option key={r.id} value={r.id}>{r.rnd} · {r.venue}{r.tc ? " (Triple Crown)" : ""}</option>)}</select></label>
      <label>Saved drafts<select disabled={!drafts.length} value="" onChange={e=>open(+e.target.value)}>
        <option value="" disabled>{drafts.length ? "Open saved draft ("+drafts.length+")" : "No saved drafts"}</option>
        {drafts.map(r=><option key={r.id} value={r.id}>{r.season} · {r.sport} {r.rnd} · {r.venue}</option>)}</select></label>
    </fieldset>}
    {error && <p role="alert">{error} <button onClick={()=>open(id)}>Reload</button></p>}
    {!doc && !error && <p role="status">Loading race data…</p>}
    {doc && value && <div className="nl-layout">
      <section className="nl-editor">
        <div className="nl-line"><small>{doc.sport} · {doc.date}</small>
          <button disabled={!!deliveryBusy} onClick={()=>{if(window.confirm("Replace the editor contents with the generated defaults?")) setValue(doc.defaults);}}>Reset to race data</button></div>
        <Composer doc={doc} value={value} panel={panel} setPanel={setPanel} busy={deliveryBusy} change={patch=>setValue({...value,...patch})}/>
        {panel === "Resend" && <NewsletterDelivery id={id} revision={doc.revision} dirty={dirty || saving}
          subject={value.subject} request={request} busy={deliveryBusy} setBusy={setDeliveryBusy}/>}
      </section>
      <Preview key={id} id={id} settings={value} />
    </div>}
  </main>;
}
