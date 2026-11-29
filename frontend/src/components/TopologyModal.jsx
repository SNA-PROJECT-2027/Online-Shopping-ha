import { useEffect, useState } from "react";
import { RefreshCw, Server, Database, X, CheckCircle2, AlertTriangle } from "lucide-react";
import { systemApi } from "../services/api";

export default function TopologyModal({ open, onClose }) {
  const [topology, setTopology] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const probe = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await systemApi.topology();
      setTopology(data);
      setHistory((prev) => [
        {
          time: new Date().toLocaleTimeString(),
          serverId: data.appServer?.serverId,
          pgAddr: data.database?.pgbouncerOrPrimary?.nodeAddr,
          latencyMs: data.database?.pgbouncerOrPrimary?.latencyMs,
        },
        ...prev.slice(0, 5),
      ]);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) probe();
  }, [open]);

  if (!open) return null;

  const primaryOk = topology?.database?.pgbouncerOrPrimary?.connected;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-[1px]">
      <div className="w-full max-w-xl bg-[#f4f4f2] border border-[#111111] p-6 shadow-2xl">
        <div className="flex items-center justify-between pb-4 border-b border-[#dcdcd7]">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#6b6b68]">
              HAProxy / PgBouncer / Patroni
            </p>
            <h2 className="font-display-tight text-2xl font-black uppercase mt-1">
              Topology Diagnostics
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 hover:bg-[#e5e5e1]"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4 text-xs">
          {error && (
            <div className="p-3 bg-red-50 border border-red-300 text-red-800 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {topology && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3.5 bg-white border border-[#dcdcd7]">
                <div className="flex items-center gap-2 font-semibold uppercase tracking-wider text-[11px]">
                  <Server className="w-3.5 h-3.5" />
                  App Server (Round-Robin)
                </div>
                <dl className="mt-2.5 space-y-1 font-mono text-[11px] text-[#333]">
                  <div className="flex justify-between">
                    <dt>SERVER_ID:</dt>
                    <dd className="font-semibold text-[#111]">{topology.appServer.serverId}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt>HOSTNAME:</dt>
                    <dd>{topology.appServer.hostname}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt>PORT:</dt>
                    <dd>:{topology.appServer.port}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt>UPTIME:</dt>
                    <dd>{topology.appServer.uptimeSeconds}s</dd>
                  </div>
                </dl>
              </div>

              <div className="p-3.5 bg-white border border-[#dcdcd7]">
                <div className="flex items-center justify-between font-semibold uppercase tracking-wider text-[11px]">
                  <span className="flex items-center gap-2">
                    <Database className="w-3.5 h-3.5" />
                    PostgreSQL / PgBouncer
                  </span>
                  {primaryOk ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-600" />
                  )}
                </div>
                <dl className="mt-2.5 space-y-1 font-mono text-[11px] text-[#333]">
                  <div className="flex justify-between">
                    <dt>PRIMARY:</dt>
                    <dd>{primaryOk ? "CONNECTED" : "UNREACHABLE"}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt>PG NODE:</dt>
                    <dd>{topology.database.pgbouncerOrPrimary.nodeAddr || "-"}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt>IN RECOVERY:</dt>
                    <dd>{String(Boolean(topology.database.pgbouncerOrPrimary.inRecovery))}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt>REPLICA POOL:</dt>
                    <dd>
                      {topology.database.readReplica.dedicatedUrlConfigured
                        ? topology.database.readReplica.connected
                          ? "CONNECTED (:5001)"
                          : "FALLBACK"
                        : "SINGLE ENDPOINT"}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          )}

          {history.length > 0 && (
            <div className="bg-white border border-[#dcdcd7] p-3">
              <p className="text-[11px] uppercase tracking-wider text-[#6b6b68] mb-2">
                Recent /api/topology Probes (verify HAProxy round-robin)
              </p>
              <div className="space-y-1 font-mono text-[11px]">
                {history.map((h, idx) => (
                  <div key={idx} className="flex justify-between border-b border-[#f0f0ec] py-1 last:border-0">
                    <span className="text-[#6b6b68]">{h.time}</span>
                    <span className="font-semibold">{h.serverId}</span>
                    <span>pg:{h.pgAddr || "local"} ({h.latencyMs ?? "-"}ms)</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <span className="text-[11px] text-[#6b6b68]">
              HAProxy #1 health endpoint: <code className="font-mono">GET /health</code>
            </span>
            <button
              type="button"
              onClick={probe}
              disabled={loading}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#111111] text-white text-xs uppercase tracking-wider hover:bg-black disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              Ping /api/topology
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
