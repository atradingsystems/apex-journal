"use client";
import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/navigation";
import Link from "next/link";

const G = "#D4AF37";

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [success, setSuccess] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setSuccess("");

    if (mode === "login") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) { setError(error.message); setLoading(false); return; }
      router.push("/dashboard");
    } else {
      const { error } = await supabase.auth.signUp({ email, password });
      if (error) { setError(error.message); setLoading(false); return; }
      setSuccess("Check your email to confirm your account, then log in.");
    }
    setLoading(false);
  }

  return (
    <div style={{ background: "#000", minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 20, fontFamily: "Arial Black, Arial, sans-serif" }}>

      <Link href="/" style={{ display: "flex", alignItems: "center", gap: 8, textDecoration: "none", marginBottom: 40 }}>
        <span style={{ color: "#fff", fontWeight: 900, fontSize: 22, letterSpacing: 2 }}>APEX</span>
        <span style={{ color: G, fontWeight: 400, fontSize: 13, letterSpacing: 4 }}>JOURNAL</span>
      </Link>

      <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 24, padding: "44px 40px", width: "100%", maxWidth: 420 }}>
        <h1 style={{ fontSize: 28, fontWeight: 900, marginBottom: 8, textAlign: "center" }}>
          {mode === "login" ? "Welcome back" : "Create account"}
        </h1>
        <p style={{ color: "rgba(255,255,255,0.4)", fontSize: 15, textAlign: "center", marginBottom: 32, fontWeight: 400 }}>
          {mode === "login" ? "Sign in to your journal" : "Start tracking your trades"}
        </p>

        {error && (
          <div style={{ background: "rgba(255,23,68,0.1)", border: "1px solid rgba(255,23,68,0.3)", borderRadius: 10, padding: "12px 16px", marginBottom: 20, color: "#ff1744", fontSize: 14 }}>
            {error}
          </div>
        )}

        {success && (
          <div style={{ background: "rgba(0,200,83,0.1)", border: "1px solid rgba(0,200,83,0.3)", borderRadius: 10, padding: "12px 16px", marginBottom: 20, color: "#00c853", fontSize: 14 }}>
            {success}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div>
            <label style={{ color: "rgba(255,255,255,0.4)", fontSize: 11, letterSpacing: 2, display: "block", marginBottom: 6 }}>EMAIL</label>
            <input type="email" value={email} onChange={e => setEmail(e.target.value)} required placeholder="you@example.com" />
          </div>
          <div>
            <label style={{ color: "rgba(255,255,255,0.4)", fontSize: 11, letterSpacing: 2, display: "block", marginBottom: 6 }}>PASSWORD</label>
            <input type="password" value={password} onChange={e => setPassword(e.target.value)} required placeholder="••••••••" />
          </div>
          <button type="submit" disabled={loading} style={{ background: G, color: "#000", fontWeight: 900, padding: "16px", borderRadius: 12, border: "none", cursor: loading ? "not-allowed" : "pointer", fontSize: 17, marginTop: 8, opacity: loading ? 0.7 : 1 }}>
            {loading ? "..." : mode === "login" ? "Sign In →" : "Create Account →"}
          </button>
        </form>

        <div style={{ textAlign: "center", marginTop: 24 }}>
          <button onClick={() => { setMode(mode === "login" ? "signup" : "login"); setError(""); setSuccess(""); }} style={{ background: "none", border: "none", color: "rgba(255,255,255,0.4)", cursor: "pointer", fontSize: 14 }}>
            {mode === "login" ? "Don't have an account? Sign up" : "Already have an account? Sign in"}
          </button>
        </div>
      </div>

      <p style={{ color: "rgba(255,255,255,0.2)", fontSize: 13, marginTop: 24, textAlign: "center" }}>
        $7/month after free trial · <Link href="/journal/pricing" style={{ color: G, textDecoration: "none" }}>See pricing</Link>
      </p>
    </div>
  );
}
