"use client";
import { useState, useEffect, useCallback } from "react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { format, startOfMonth, endOfMonth, eachDayOfInterval, getDay, subMonths, addMonths } from "date-fns";
import { supabase, Trade } from "@/lib/supabase";
import { parseGenericCsv } from "@/lib/parseCsv";
import { useRouter } from "next/navigation";

const G = "#D4AF37";
type Tab = "calendar" | "trades" | "stats";

export default function Dashboard() {
  const router = useRouter();
  const [trades, setTrades] = useState<Trade[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>("calendar");
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [showImport, setShowImport] = useState(false);
  const [showLogModal, setShowLogModal] = useState(false);
  const [user, setUser] = useState<{ email?: string } | null>(null);
  const [form, setForm] = useState({ date: format(new Date(), "yyyy-MM-dd"), instrument: "MNQ", direction: "LONG", entry: "", exit: "", stop: "", target: "", quantity: "1", pnl: "", commission: "4", setup: "", notes: "" });

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user) { router.push("/login"); return; }
      setUser(data.user);
      loadTrades(data.user.id);
    });
  }, [router]);

  async function loadTrades(userId: string) {
    setLoading(true);
    const { data, error } = await supabase
      .from("trades")
      .select("*")
      .eq("user_id", userId)
      .order("date", { ascending: false });
    if (!error && data) setTrades(data as Trade[]);
    setLoading(false);
  }

  async function handleLogTrade(e: React.FormEvent) {
    e.preventDefault();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const pnl = parseFloat(form.pnl);
    const commission = parseFloat(form.commission) || 0;
    const net_pnl = pnl - commission;
    const { error } = await supabase.from("trades").insert({
      user_id: user.id,
      date: form.date,
      instrument: form.instrument,
      direction: form.direction,
      entry: parseFloat(form.entry) || 0,
      exit: parseFloat(form.exit) || 0,
      stop: parseFloat(form.stop) || 0,
      target: parseFloat(form.target) || 0,
      quantity: parseFloat(form.quantity) || 1,
      pnl,
      commission,
      net_pnl,
      rr: 0,
      result: net_pnl > 0 ? "WIN" : net_pnl < 0 ? "LOSS" : "BE",
      setup: form.setup,
      notes: form.notes,
    });
    if (!error) {
      setShowLogModal(false);
      loadTrades(user.id);
    }
  }

  const handleCsvUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const text = await file.text();
    const parsed = parseGenericCsv(text);
    if (parsed.length === 0) { alert("Could not parse CSV."); return; }
    const rows = parsed.map(t => ({ ...t, user_id: user.id }));
    const { error } = await supabase.from("trades").insert(rows);
    if (!error) { alert(`✅ Imported ${parsed.length} trades!`); loadTrades(user.id); }
    else alert("Import error: " + error.message);
    setShowImport(false);
  }, []);

  async function handleSignOut() {
    await supabase.auth.signOut();
    router.push("/login");
  }

  // Aggregations
  const pnlByDate: Record<string, number> = {};
  for (const t of trades) {
    pnlByDate[t.date] = (pnlByDate[t.date] || 0) + t.net_pnl;
  }

  const totalPnL = trades.reduce((s, t) => s + t.net_pnl, 0);
  const wins = trades.filter(t => t.result === "WIN").length;
  const losses = trades.filter(t => t.result === "LOSS").length;
  const winRate = trades.length > 0 ? Math.round((wins / trades.length) * 100) : 0;
  const avgWin = wins > 0 ? trades.filter(t => t.result === "WIN").reduce((s, t) => s + t.net_pnl, 0) / wins : 0;
  const avgLoss = losses > 0 ? Math.abs(trades.filter(t => t.result === "LOSS").reduce((s, t) => s + t.net_pnl, 0) / losses) : 0;
  const profitFactor = avgLoss > 0 ? (avgWin * wins) / (avgLoss * losses) : 0;

  const sortedForChart = [...trades].sort((a, b) => a.date.localeCompare(b.date));
  let running = 0;
  const chartData = sortedForChart.map(t => { running += t.net_pnl; return { date: t.date.slice(5), pnl: Math.round(running) }; });

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const days = eachDayOfInterval({ start: monthStart, end: monthEnd });
  const startPad = getDay(monthStart);

  if (loading) return (
    <div style={{ background: "#000", minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ color: G, fontSize: 18, letterSpacing: 2 }}>Loading...</div>
    </div>
  );

  return (
    <div style={{ background: "#000", minHeight: "100vh", fontFamily: "Arial Black, Arial, sans-serif" }}>
      {/* Nav */}
      <nav style={{ borderBottom: "1px solid rgba(255,255,255,0.07)", padding: "16px 32px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ color: "#fff", fontWeight: 900, fontSize: 20, letterSpacing: 2 }}>APEX</span>
          <span style={{ color: G, fontWeight: 400, fontSize: 12, letterSpacing: 4 }}>JOURNAL</span>
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <button onClick={() => setShowLogModal(true)} style={{ background: G, color: "#000", border: "none", padding: "9px 20px", borderRadius: 999, cursor: "pointer", fontSize: 13, fontWeight: 900 }}>+ Log Trade</button>
          <button onClick={() => setShowImport(true)} style={{ background: "rgba(255,255,255,0.05)", color: "#fff", border: "1px solid rgba(255,255,255,0.1)", padding: "9px 20px", borderRadius: 999, cursor: "pointer", fontSize: 13, fontWeight: 700 }}>📂 Import</button>
          <span style={{ color: "rgba(255,255,255,0.3)", fontSize: 13 }}>{user?.email}</span>
          <button onClick={handleSignOut} style={{ background: "none", color: "rgba(255,255,255,0.3)", border: "none", cursor: "pointer", fontSize: 13 }}>Sign out</button>
        </div>
      </nav>

      <div style={{ maxWidth: 1200, margin: "0 auto", padding: "32px 24px" }}>
        {/* Stats */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 12, marginBottom: 28 }}>
          {[
            { label: "NET P&L", value: `${totalPnL >= 0 ? "+" : ""}$${Math.round(totalPnL).toLocaleString()}`, color: totalPnL >= 0 ? "#00c853" : "#ff1744" },
            { label: "WIN RATE", value: `${winRate}%`, color: G },
            { label: "TRADES", value: trades.length.toString(), color: "#fff" },
            { label: "WINS", value: wins.toString(), color: "#00c853" },
            { label: "LOSSES", value: losses.toString(), color: "#ff1744" },
            { label: "PROFIT FACTOR", value: profitFactor > 0 ? profitFactor.toFixed(2) : "—", color: G },
          ].map(s => (
            <div key={s.label} style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 14, padding: "18px 16px" }}>
              <div style={{ color: "rgba(255,255,255,0.35)", fontSize: 10, letterSpacing: 2, marginBottom: 6 }}>{s.label}</div>
              <div style={{ color: s.color, fontWeight: 900, fontSize: 26, letterSpacing: -1 }}>{s.value}</div>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div style={{ display: "flex", gap: 4, marginBottom: 24, background: "rgba(255,255,255,0.04)", borderRadius: 12, padding: 4, width: "fit-content" }}>
          {(["calendar", "trades", "stats"] as Tab[]).map(t => (
            <button key={t} onClick={() => setTab(t)} style={{ background: tab === t ? G : "transparent", color: tab === t ? "#000" : "rgba(255,255,255,0.5)", border: "none", cursor: "pointer", padding: "9px 22px", borderRadius: 9, fontWeight: 900, fontSize: 13, letterSpacing: 1, textTransform: "uppercase" as const }}>
              {t === "calendar" ? "📅 Calendar" : t === "trades" ? "📋 Trades" : "📊 Stats"}
            </button>
          ))}
        </div>

        {/* CALENDAR */}
        {tab === "calendar" && (
          <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 20, padding: 28 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
              <button onClick={() => setCurrentMonth(subMonths(currentMonth, 1))} style={{ background: "none", border: "1px solid rgba(255,255,255,0.1)", color: "#fff", borderRadius: 8, padding: "8px 16px", cursor: "pointer", fontSize: 18 }}>‹</button>
              <div style={{ fontWeight: 900, fontSize: 22 }}>{format(currentMonth, "MMMM yyyy")}</div>
              <button onClick={() => setCurrentMonth(addMonths(currentMonth, 1))} style={{ background: "none", border: "1px solid rgba(255,255,255,0.1)", color: "#fff", borderRadius: 8, padding: "8px 16px", cursor: "pointer", fontSize: 18 }}>›</button>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 6, marginBottom: 6 }}>
              {["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(d => (
                <div key={d} style={{ textAlign: "center", color: "rgba(255,255,255,0.25)", fontSize: 12, letterSpacing: 1, padding: "6px 0" }}>{d}</div>
              ))}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 6 }}>
              {Array.from({ length: startPad }).map((_, i) => <div key={`pad-${i}`} style={{ height: 80 }} />)}
              {days.map(day => {
                const dateStr = format(day, "yyyy-MM-dd");
                const dayPnL = pnlByDate[dateStr];
                const hasData = dayPnL !== undefined;
                const isWeekend = getDay(day) === 0 || getDay(day) === 6;
                return (
                  <div key={dateStr} style={{ height: 80, borderRadius: 12, padding: "10px 8px", background: hasData ? dayPnL > 0 ? "rgba(0,200,83,0.15)" : "rgba(255,23,68,0.15)" : isWeekend ? "rgba(255,255,255,0.01)" : "rgba(255,255,255,0.03)", border: hasData ? dayPnL > 0 ? "1px solid rgba(0,200,83,0.35)" : "1px solid rgba(255,23,68,0.35)" : "1px solid rgba(255,255,255,0.05)", display: "flex", flexDirection: "column" as const, justifyContent: "space-between" }}>
                    <div style={{ fontSize: 12, color: "rgba(255,255,255,0.4)" }}>{format(day, "d")}</div>
                    {hasData && <div style={{ fontSize: 13, fontWeight: 900, color: dayPnL > 0 ? "#00c853" : "#ff1744" }}>{dayPnL > 0 ? "+" : ""}${Math.round(dayPnL).toLocaleString()}</div>}
                  </div>
                );
              })}
            </div>
            {trades.length === 0 && (
              <div style={{ textAlign: "center", padding: "40px", color: "rgba(255,255,255,0.3)" }}>
                <div style={{ fontSize: 36, marginBottom: 12 }}>📅</div>
                <div style={{ fontSize: 16, fontWeight: 400 }}>No trades yet. Log a trade or import your Tradovate CSV to get started.</div>
              </div>
            )}
          </div>
        )}

        {/* TRADES */}
        {tab === "trades" && (
          <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 20, overflow: "hidden" }}>
            {trades.length === 0 ? (
              <div style={{ textAlign: "center", padding: "60px", color: "rgba(255,255,255,0.3)" }}>
                <div style={{ fontSize: 36, marginBottom: 12 }}>📋</div>
                <div>No trades yet. Click Log Trade or import a CSV.</div>
              </div>
            ) : (
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.07)" }}>
                    {["DATE","INSTRUMENT","SIDE","ENTRY","EXIT","QTY","NET P&L","RESULT","SETUP"].map(h => (
                      <th key={h} style={{ padding: "14px 16px", color: "rgba(255,255,255,0.3)", fontSize: 10, letterSpacing: 2, textAlign: "left" as const, fontWeight: 400 }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {trades.map((t, i) => (
                    <tr key={t.id} style={{ borderBottom: "1px solid rgba(255,255,255,0.04)", background: i % 2 === 0 ? "transparent" : "rgba(255,255,255,0.01)" }}>
                      <td style={{ padding: "14px 16px", color: "rgba(255,255,255,0.5)", fontSize: 13 }}>{t.date}</td>
                      <td style={{ padding: "14px 16px", color: "#fff", fontWeight: 900, fontSize: 14 }}>{t.instrument}</td>
                      <td style={{ padding: "14px 16px" }}><span style={{ background: t.direction === "LONG" ? "rgba(0,200,83,0.12)" : "rgba(255,23,68,0.12)", color: t.direction === "LONG" ? "#00c853" : "#ff1744", padding: "3px 10px", borderRadius: 5, fontSize: 11, fontWeight: 900 }}>{t.direction}</span></td>
                      <td style={{ padding: "14px 16px", color: "rgba(255,255,255,0.6)", fontSize: 13 }}>{t.entry}</td>
                      <td style={{ padding: "14px 16px", color: "rgba(255,255,255,0.6)", fontSize: 13 }}>{t.exit}</td>
                      <td style={{ padding: "14px 16px", color: "rgba(255,255,255,0.4)", fontSize: 13 }}>{t.quantity}</td>
                      <td style={{ padding: "14px 16px", color: t.net_pnl >= 0 ? "#00c853" : "#ff1744", fontWeight: 900, fontSize: 14 }}>{t.net_pnl >= 0 ? "+" : ""}${Math.round(t.net_pnl).toLocaleString()}</td>
                      <td style={{ padding: "14px 16px" }}><span style={{ background: t.result === "WIN" ? "rgba(0,200,83,0.1)" : "rgba(255,23,68,0.1)", color: t.result === "WIN" ? "#00c853" : "#ff1744", border: `1px solid ${t.result === "WIN" ? "rgba(0,200,83,0.3)" : "rgba(255,23,68,0.3)"}`, padding: "3px 12px", borderRadius: 999, fontSize: 11, fontWeight: 900 }}>{t.result}</span></td>
                      <td style={{ padding: "14px 16px", color: G, fontSize: 12 }}>{t.setup || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* STATS */}
        {tab === "stats" && (
          <div style={{ display: "flex", flexDirection: "column" as const, gap: 20 }}>
            <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 20, padding: 28 }}>
              <div style={{ color: "rgba(255,255,255,0.35)", fontSize: 11, letterSpacing: 2, marginBottom: 20 }}>CUMULATIVE NET P&L</div>
              {chartData.length > 0 ? (
                <ResponsiveContainer width="100%" height={220}>
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                    <XAxis dataKey="date" stroke="rgba(255,255,255,0.15)" tick={{ fontSize: 11, fill: "rgba(255,255,255,0.3)" }} />
                    <YAxis stroke="rgba(255,255,255,0.15)" tick={{ fontSize: 11, fill: "rgba(255,255,255,0.3)" }} tickFormatter={(v: number) => `$${v}`} />
                    <Tooltip contentStyle={{ background: "#111", border: "1px solid #D4AF37", borderRadius: 10, color: "#fff", fontSize: 13 }} formatter={(v: unknown) => [`$${v}`, "Net P&L"]} />
                    <Line type="monotone" dataKey="pnl" stroke={G} strokeWidth={2.5} dot={{ fill: G, r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div style={{ textAlign: "center", padding: 40, color: "rgba(255,255,255,0.3)" }}>No data yet</div>
              )}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16 }}>
              {[
                { label: "Avg Win", value: wins > 0 ? `+$${Math.round(avgWin).toLocaleString()}` : "—", color: "#00c853" },
                { label: "Avg Loss", value: losses > 0 ? `-$${Math.round(avgLoss).toLocaleString()}` : "—", color: "#ff1744" },
                { label: "Profit Factor", value: profitFactor > 0 ? profitFactor.toFixed(2) : "—", color: G },
                { label: "Total Commission", value: `$${trades.reduce((s, t) => s + t.commission, 0).toFixed(2)}`, color: "rgba(255,255,255,0.5)" },
                { label: "Best Trade", value: trades.length > 0 ? `+$${Math.round(Math.max(...trades.map(t => t.net_pnl))).toLocaleString()}` : "—", color: "#00c853" },
                { label: "Worst Trade", value: trades.length > 0 ? `$${Math.round(Math.min(...trades.map(t => t.net_pnl))).toLocaleString()}` : "—", color: "#ff1744" },
              ].map(s => (
                <div key={s.label} style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 16, padding: 22 }}>
                  <div style={{ color: "rgba(255,255,255,0.35)", fontSize: 11, letterSpacing: 2, marginBottom: 8 }}>{s.label.toUpperCase()}</div>
                  <div style={{ color: s.color, fontWeight: 900, fontSize: 28 }}>{s.value}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Log Trade Modal */}
      {showLogModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.9)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50, padding: 20 }}>
          <div style={{ background: "#0a0a0a", border: "1px solid rgba(212,175,55,0.3)", borderRadius: 24, padding: 40, width: "100%", maxWidth: 520, maxHeight: "90vh", overflowY: "auto" as const }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
              <h2 style={{ fontSize: 22, fontWeight: 900 }}>Log Trade</h2>
              <button onClick={() => setShowLogModal(false)} style={{ background: "none", border: "none", color: "rgba(255,255,255,0.4)", fontSize: 24, cursor: "pointer" }}>×</button>
            </div>
            <form onSubmit={handleLogTrade} style={{ display: "flex", flexDirection: "column" as const, gap: 14 }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div>
                  <label style={{ color: "rgba(255,255,255,0.4)", fontSize: 11, letterSpacing: 2, display: "block", marginBottom: 6 }}>DATE</label>
                  <input type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} required />
                </div>
                <div>
                  <label style={{ color: "rgba(255,255,255,0.4)", fontSize: 11, letterSpacing: 2, display: "block", marginBottom: 6 }}>INSTRUMENT</label>
                  <select value={form.instrument} onChange={e => setForm({ ...form, instrument: e.target.value })}>
                    {["ES","NQ","MNQ","MES","RTY","YM"].map(i => <option key={i} value={i}>{i}</option>)}
                  </select>
                </div>
                <div>
                  <label style={{ color: "rgba(255,255,255,0.4)", fontSize: 11, letterSpacing: 2, display: "block", marginBottom: 6 }}>DIRECTION</label>
                  <select value={form.direction} onChange={e => setForm({ ...form, direction: e.target.value })}>
                    <option value="LONG">Long</option>
                    <option value="SHORT">Short</option>
                  </select>
                </div>
                <div>
                  <label style={{ color: "rgba(255,255,255,0.4)", fontSize: 11, letterSpacing: 2, display: "block", marginBottom: 6 }}>QUANTITY</label>
                  <input type="number" value={form.quantity} onChange={e => setForm({ ...form, quantity: e.target.value })} />
                </div>
                <div>
                  <label style={{ color: "rgba(255,255,255,0.4)", fontSize: 11, letterSpacing: 2, display: "block", marginBottom: 6 }}>ENTRY</label>
                  <input type="number" step="0.25" value={form.entry} onChange={e => setForm({ ...form, entry: e.target.value })} />
                </div>
                <div>
                  <label style={{ color: "rgba(255,255,255,0.4)", fontSize: 11, letterSpacing: 2, display: "block", marginBottom: 6 }}>EXIT</label>
                  <input type="number" step="0.25" value={form.exit} onChange={e => setForm({ ...form, exit: e.target.value })} />
                </div>
                <div>
                  <label style={{ color: "rgba(255,255,255,0.4)", fontSize: 11, letterSpacing: 2, display: "block", marginBottom: 6 }}>NET P&L ($)</label>
                  <input type="number" step="0.01" value={form.pnl} onChange={e => setForm({ ...form, pnl: e.target.value })} required />
                </div>
                <div>
                  <label style={{ color: "rgba(255,255,255,0.4)", fontSize: 11, letterSpacing: 2, display: "block", marginBottom: 6 }}>COMMISSION ($)</label>
                  <input type="number" step="0.01" value={form.commission} onChange={e => setForm({ ...form, commission: e.target.value })} />
                </div>
              </div>
              <div>
                <label style={{ color: "rgba(255,255,255,0.4)", fontSize: 11, letterSpacing: 2, display: "block", marginBottom: 6 }}>SETUP TAG</label>
                <select value={form.setup} onChange={e => setForm({ ...form, setup: e.target.value })}>
                  {["","8AM ORB","FVG","Liquidity Sweep","Displacement","Killzone","Breaker","Other"].map(s => <option key={s} value={s}>{s || "— None —"}</option>)}
                </select>
              </div>
              <div>
                <label style={{ color: "rgba(255,255,255,0.4)", fontSize: 11, letterSpacing: 2, display: "block", marginBottom: 6 }}>NOTES</label>
                <textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} rows={2} style={{ resize: "none" as const }} />
              </div>
              <button type="submit" style={{ background: G, color: "#000", fontWeight: 900, padding: 16, borderRadius: 12, border: "none", cursor: "pointer", fontSize: 17, marginTop: 8 }}>Save Trade</button>
            </form>
          </div>
        </div>
      )}

      {/* Import Modal */}
      {showImport && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.9)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50, padding: 20 }}>
          <div style={{ background: "#0a0a0a", border: "1px solid rgba(212,175,55,0.3)", borderRadius: 24, padding: 40, width: "100%", maxWidth: 480 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
              <h2 style={{ fontSize: 22, fontWeight: 900 }}>Import Trades</h2>
              <button onClick={() => setShowImport(false)} style={{ background: "none", border: "none", color: "rgba(255,255,255,0.4)", fontSize: 24, cursor: "pointer" }}>×</button>
            </div>
            <div style={{ background: "rgba(212,175,55,0.06)", border: "1px solid rgba(212,175,55,0.2)", borderRadius: 14, padding: 20, marginBottom: 20 }}>
              <div style={{ color: G, fontWeight: 900, fontSize: 15, marginBottom: 6 }}>📂 Tradovate CSV Export</div>
              <div style={{ color: "rgba(255,255,255,0.5)", fontSize: 13, lineHeight: 1.6 }}>In Tradovate: <strong style={{ color: "#fff" }}>Performance → Trades → Export</strong></div>
            </div>
            <label style={{ display: "block", background: "rgba(255,255,255,0.04)", border: "2px dashed rgba(255,255,255,0.15)", borderRadius: 14, padding: 32, textAlign: "center" as const, cursor: "pointer" }}>
              <input type="file" accept=".csv" onChange={handleCsvUpload} style={{ display: "none" }} />
              <div style={{ fontSize: 36, marginBottom: 10 }}>📁</div>
              <div style={{ color: "#fff", fontWeight: 700, marginBottom: 6 }}>Click to upload CSV</div>
              <div style={{ color: "rgba(255,255,255,0.3)", fontSize: 13 }}>Tradovate, NinjaTrader, Rithmic</div>
            </label>
          </div>
        </div>
      )}
    </div>
  );
}
