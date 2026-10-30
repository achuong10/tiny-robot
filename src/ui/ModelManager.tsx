import { useState } from "react";
import type { HostState, Progress } from "../inference/host.ts";
import { host, isNative } from "../inference/host.ts";

const gb = (n: number) => `${(n / 1e9).toFixed(2)} GB`;
export function ModelManager(p: Readonly<{
  state: HostState; busy: boolean; loading: boolean; download: Progress | null; error: string | null;
  onUse: (id: string) => void; onDownload: (id: string) => void; onRemove: (id: string) => void;
  onCancel: () => void; onClose: () => void;
}>) {
  const [remove, setRemove] = useState<string | null>(null);
  const [licenseError, setLicenseError] = useState<string | null>(null);
  return <section className="model-manager" aria-label="Model management">
    <div className="panel-heading"><div><h2>Choose your robot’s model</h2><p>Downloads stay on this computer. Switching starts a fresh lesson.</p></div>
      <button className="secondary" disabled={p.busy} onClick={p.onClose}>Done</button></div>
    {p.error && <p role="alert" className="error">{p.error}</p>}
    {licenseError && <p role="alert" className="error">{licenseError}</p>}
    {(p.loading || p.download) && <div className="operation-status" role="status">
      {p.download ? <><progress max={p.download.total} value={p.download.received} aria-label="Download progress" />
        {p.download.stage === "verifying" ? "Verifying" : `${gb(p.download.received)} of ${gb(p.download.total)}`}</> : "Loading model…"}
      <button className="secondary" onClick={p.onCancel}>Cancel</button>
      {p.download && <span className="fine">Cancellation removes partial bytes; downloads restart from the beginning.</span>}
    </div>}
    <div className="model-grid">{p.state.catalog.map(m => {
      const installed = p.state.installed.includes(m.id), active = p.state.runtime?.modelId === m.id;
      return <article key={m.id} className={`catalog-card${active ? " active" : ""}`}>
        <span className="label">{m.tier}</span><h3>{m.name}</h3>
        <p className="model-state">{active ? "Ready" : installed ? "Installed" : "Not downloaded"} · {gb(m.bytes)}</p>
        <p>{m.note}</p>
        <details><summary>Model details</summary><p>Download: {m.bytes.toLocaleString()} bytes. A new download needs {gb(m.bytes + 512 * 1024 * 1024)} free; other installed models stay.</p>
          <p>License: <a href={m.licenseUrl} target="_blank" rel="noreferrer" aria-label={`${m.name} license (${m.license})`}
            onClick={e => {
              if (!isNative()) return;
              e.preventDefault(); setLicenseError(null);
              void host.openModelLicense(m.id).catch(error => setLicenseError(`Could not open ${m.name}'s license: ${String(error)}`));
            }}>{m.license}</a>. Source: {m.source}.</p>
          <p>Multiplier ×{m.multiplier.toFixed(1)} (provisional). Tested hardware details remain development observations.</p></details>
        <div className="controls">
          <button className={active ? "secondary" : "primary"} disabled={p.busy || active}
            onClick={() => installed ? p.onUse(m.id) : p.onDownload(m.id)}>
            {active ? "In use" : installed ? `Use ${m.name}` : `Download ${gb(m.bytes)}`}</button>
          {installed && <button className="link" disabled={p.busy} onClick={() => setRemove(m.id)}>Remove {m.name}</button>}
        </div>
        {remove === m.id && <div className="remove-confirm" role="group" aria-label={`Remove ${m.name}`}>
          <p>Remove {gb(m.bytes)} of model files? Saved turns, comparisons and scores stay.</p>
          <button className="secondary" disabled={p.busy} onClick={() => { setRemove(null); p.onRemove(m.id); }}>Remove model files</button>
          <button className="link" onClick={() => setRemove(null)}>Keep model</button>
        </div>}
      </article>;
    })}</div>
  </section>;
}
