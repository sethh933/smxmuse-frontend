import { useEffect, useState } from "react";

const messages = {
  create: "Created an unsent Broadcast.",
  update: "Updated the linked Broadcast.",
  link: "Linked. Update Resend to apply the editor copy.",
  refresh: "Checked the status in Resend.",
  test: "Resend accepted the test email.",
  schedule: "Resend accepted the delivery schedule."
};

export default function NewsletterDelivery({ id, revision, dirty, subject, request, busy, setBusy }) {
  const [info, setInfo] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [link, setLink] = useState("");
  const [when, setWhen] = useState("");
  const path = "/" + id + "/delivery";
  useEffect(() => {
    const controller = new AbortController();
    request(path, { signal:controller.signal }).then(setInfo).catch(err => {
      if (!controller.signal.aborted) setError(err.message);
    });
    return () => controller.abort();
  }, [path, request]);

  async function run(action) {
    if (busy) return;
    const body = {action, revision, broadcast:action === "link" ? link.trim() : info.broadcast};
    if (action === "update" && !window.confirm("Replace the linked Resend draft with this saved version? This overwrites edits made in Resend.")) return;
    if (action === "test") {
      if (!window.confirm("Send one test of “" + subject + "” to " + info.testAddress + "?")) return;
      body.confirmation = info.testAddress;
      body.request_id = crypto.randomUUID();
    }
    if (action === "schedule") {
      const date = new Date(when);
      if (!Number.isFinite(date.getTime()) || date.getTime() <= Date.now()+60000) {
        setError("Choose a time more than one minute in the future.");
        return;
      }
      if (!window.confirm("Schedule “" + subject + "” for all subscribers in segment " + info.segment +
        " on " + date.toString() + "? This will deliver the newsletter automatically.")) return;
      body.when = date.toISOString();
      body.confirmation = info.segment;
    }
    setBusy(action);
    setMessage("");
    setError("");
    try {
      const result = await request(path, { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(body) });
      setInfo(result);
      if (result.status !== "unknown") setMessage(messages[action]);
    } catch (err) { setError(err.message); }
    finally { setBusy(""); }
  }

  const locked = busy || !revision || dirty;
  const ready = info && info.status === "draft" && info.synced === revision && !locked;
  return <section className="nl-delivery" aria-label="Resend delivery">
    <div className="nl-line"><strong>Resend Broadcast</strong>
      <a href="https://resend.com/broadcasts" target="_blank" rel="noreferrer">Open Resend ↗</a>
    </div>
    {error && <p role="alert">{error}</p>}
    {!info && !error && <p>Checking configuration…</p>}
    {info && !info.configured && <p>Configure the backend Resend key and segment to enable delivery.</p>}
    {info?.configured && <>
      <small>From {info.sender}</small>
      {(!revision || dirty) && <p className="nl-info">Save your draft before using delivery controls.</p>}
      {info.broadcast ? <>
        <div className="nl-line">
          <b>{info.status === "draft" ? (ready ? "In sync" : "Draft · update needed") : info.status}</b>
          <button disabled={!!busy || !revision} onClick={()=>run("refresh")}>Refresh status</button>
        </div>
        <small>Broadcast ID · {info.broadcast}</small>
        {info.scheduled && <p>Scheduled for {new Date(info.scheduled).toLocaleString()}</p>}
        {info.status === "draft" && <button disabled={!!locked} onClick={()=>run("update")}>Update Resend draft</button>}
      </> : <>
        {info.status === "unknown" ? <p role="alert">Creation status unknown. Check Resend and link the existing draft before retrying.</p> :
          <button disabled={!!locked} onClick={()=>run("create")}>Create Resend draft</button>}
        <details open={info.status === "unknown"}>
          <summary>Link an existing draft</summary>
          <label className="nl-field">Broadcast ID
            <input value={link} placeholder="Paste the ID from Resend" onChange={e=>setLink(e.target.value)} />
          </label>
          <button disabled={!!locked || !link.trim()} onClick={()=>run("link")}>Link draft</button>
        </details>
      </>}
      {(!info.broadcast || info.status === "draft") && <>
        <hr/>
        <strong>Test email</strong>
        <small>Only {info.testAddress} receives a test. The unsubscribe link is inactive.</small>
        <button disabled={!ready} onClick={()=>run("test")}>Send test email</button>
        <hr/>
        <strong>Schedule delivery</strong>
        <small>Segment · {info.segment}</small>
        {!info.postal && <p className="nl-info">Add NEWSLETTER_POSTAL_ADDRESS on the server and update the draft to enable scheduling.</p>}
        <label className="nl-field">Delivery time · {Intl.DateTimeFormat().resolvedOptions().timeZone}
          <input type="datetime-local" value={when} onChange={e=>setWhen(e.target.value)} />
        </label>
        <button disabled={!ready || !info.postal || !when} onClick={()=>run("schedule")}>Schedule for subscribers</button>
      </>}
      <div role="status">{busy ? "Contacting Resend…" : message}</div>
    </>}
  </section>;
}
