"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity, AppWindow, CheckCircle2, CircleAlert, Clock3, Cpu, FileText,
  HardDrive, LoaderCircle, Monitor, Play, RotateCcw, Search, Terminal,
} from "lucide-react";
import { ToolBadge, ToolCard, ToolMessage, ToolWorkspace } from "@/components/ToolWorkspace";
import {
  getSystemInformation, launchApplication, searchLocalFiles,
  type LocalFile, type SystemInformation,
} from "@/lib/automation";

type Result = { id: number; action: string; message: string; success: boolean; time: Date };
const time = (date: Date) => date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });

export default function AutomationPage() {
  const [system, setSystem] = useState<SystemInformation | null>(null);
  const [systemLoading, setSystemLoading] = useState(true);
  const [systemError, setSystemError] = useState("");
  const [launching, setLaunching] = useState("");
  const [appName, setAppName] = useState("");
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const [files, setFiles] = useState<LocalFile[]>([]);
  const [searchError, setSearchError] = useState("");
  const [results, setResults] = useState<Result[]>([]);

  const log = useCallback((action: string, message: string, success: boolean) => {
    const entry = { id: Date.now() + Math.random(), action, message, success, time: new Date() };
    setResults(current => [entry, ...current].slice(0, 20));
  }, []);
  const loadSystem = useCallback(async (record = false) => {
    setSystemLoading(true); setSystemError("");
    try {
      const response = await getSystemInformation();
      setSystem(response.data);
      if (record) log("System information", "System information refreshed.", true);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "System information unavailable.";
      setSystemError(message);
      if (record) log("System information", message, false);
    } finally { setSystemLoading(false); }
  }, [log]);
  useEffect(() => { void loadSystem(); }, [loadSystem]);

  async function launch(name: string) {
    if (!name.trim() || launching) return;
    setLaunching(name);
    try {
      const response = await launchApplication(name.trim());
      log("Launch " + name, response.message, response.success);
    } catch (cause) { log("Launch " + name, cause instanceof Error ? cause.message : "Launch failed.", false); }
    finally { setLaunching(""); }
  }
  async function search(event: React.FormEvent) {
    event.preventDefault();
    if (query.trim().length < 2 || searching) return;
    setSearching(true); setSearchError(""); setSearched(false);
    try {
      const response = await searchLocalFiles(query.trim());
      setFiles(response.results); setSearched(true);
      log("File search", response.count + " result" + (response.count === 1 ? "" : "s") + " for “" + query.trim() + "”.", true);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "File search failed.";
      setSearchError(message); setFiles([]); log("File search", message, false);
    } finally { setSearching(false); }
  }

  return <ToolWorkspace active="automation" title="Automation" description="Run supported local actions and review their results.">
    <div className="tw-stack">
      <ToolCard icon={Monitor} title="System information" subtitle="Current information from the local backend."
        action={<button className="tw-plain" disabled={systemLoading} onClick={() => void loadSystem(true)}><RotateCcw size={15} className={systemLoading ? "tw-spin" : ""}/> Refresh</button>}>
        <div className="tw-card-body">
          {systemError && <ToolMessage error>{systemError}</ToolMessage>}
          {systemLoading && !system ? <div className="tw-empty"><LoaderCircle size={23} className="tw-spin"/><p>Loading system information…</p></div>
            : system ? <>
              <div className="tw-system-grid">
                {[
                  { icon: Monitor, label: "Operating system", value: system.operating_system + " " + system.os_release },
                  { icon: Cpu, label: "CPU cores", value: system.cpu_cores ?? "Unavailable" },
                  { icon: Activity, label: "Architecture", value: system.architecture },
                  { icon: Terminal, label: "Python runtime", value: system.python_version },
                ].map(({ icon: Icon, label, value }) => <div className="tw-metric" key={label}>
                  <Icon size={17}/><span>{label}</span><strong>{value}</strong>
                </div>)}
              </div>
              <div className="tw-system-details"><span>Computer <strong>{system.computer_name}</strong></span>
                {system.processor && <span>Processor <strong>{system.processor}</strong></span>}
              </div>
              {!!system.disks.length && <div className="tw-disks">{system.disks.map(disk => {
                const percentage = disk.total_gb ? Math.min(100, disk.used_gb / disk.total_gb * 100) : 0;
                return <div className="tw-disk" key={disk.drive}><div><span><HardDrive size={15}/> {disk.drive}</span><small>{disk.used_gb} / {disk.total_gb} GB</small></div>
                  <div className="tw-meter"><i style={{ width: percentage + "%" }}/></div></div>;
              })}</div>}
            </> : <p className="tw-muted-line">System information is unavailable.</p>}
        </div>
      </ToolCard>

      <div className="tw-automation-grid">
        <ToolCard icon={AppWindow} title="Launch application" subtitle="Open an application supported by NEXUS.">
          <div className="tw-card-body">
            <div className="tw-app-list">{["notepad", "calculator", "paint"].map(name => <button key={name} disabled={!!launching} onClick={() => void launch(name)}>
              <span className="tw-app-icon"><AppWindow size={17}/></span><strong>{name.charAt(0).toUpperCase() + name.slice(1)}</strong>
              {launching === name ? <LoaderCircle size={15} className="tw-spin"/> : <Play size={14}/>}
            </button>)}</div>
            <form className="tw-inline-form tw-custom-launch" onSubmit={e => { e.preventDefault(); void launch(appName); }}>
              <label className="tw-input-wrap"><input value={appName} onChange={e => setAppName(e.target.value)} placeholder="Application name" aria-label="Application name" maxLength={50}/></label>
              <button className="tw-secondary" disabled={!appName.trim() || !!launching}>Launch</button>
            </form>
          </div>
        </ToolCard>
        <ToolCard icon={Search} title="Search local files" subtitle="Search the folders available to NEXUS.">
          <div className="tw-card-body">
            <form className="tw-inline-form" onSubmit={search}>
              <label className="tw-input-wrap"><Search size={16}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="File name" aria-label="File name" maxLength={100}/></label>
              <button className="tw-secondary" disabled={searching || query.trim().length < 2}>{searching ? "Searching…" : "Search"}</button>
            </form>
            {searchError && <ToolMessage error>{searchError}</ToolMessage>}
            {searched && !files.length && <p className="tw-muted-line">No files found.</p>}
            {!!files.length && <div className="tw-result-list">{files.map(file => <div className="tw-file-result" key={file.path}>
              <FileText size={17}/><span><strong>{file.name}</strong><small>{file.path}</small></span>
            </div>)}</div>}
            {!searched && !searching && !searchError && <div className="tw-search-hint"><Search size={20}/><span>Results will appear here.</span></div>}
          </div>
        </ToolCard>
      </div>
      <ToolCard icon={Clock3} title="Execution results" subtitle="Actions run during this session."
        action={results.length ? <button className="tw-plain" onClick={() => setResults([])}>Clear</button> : undefined}>
        <div className="tw-card-body">
          {!results.length ? <div className="tw-empty tw-empty-inline"><span className="tw-empty-icon"><Clock3 size={21}/></span><div><h3>No actions yet</h3><p>Run an action to see its result here.</p></div></div>
            : <div className="tw-log">{results.map(result => <div key={result.id} className="tw-log-row">
              {result.success ? <CheckCircle2 size={18} className="tw-success-icon"/> : <CircleAlert size={18} className="tw-fail-icon"/>}
              <div><strong>{result.action}</strong><p>{result.message}</p></div>
              <time>{time(result.time)}</time><ToolBadge tone={result.success ? "good" : "warn"}>{result.success ? "Complete" : "Failed"}</ToolBadge>
            </div>)}</div>}
        </div>
      </ToolCard>
    </div>
  </ToolWorkspace>;
}
