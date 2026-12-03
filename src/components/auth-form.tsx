"use client";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { browserSupabase } from "@/lib/supabase/client";
import { useLearning } from "./progress-provider";
import { Icon } from "./icons";
export function AuthForm() {
  const [mode, setMode] = useState<"sign-in" | "sign-up">("sign-in"), [pending, setPending] = useState(false);
  const [message, setMessage] = useState(""), [error, setError] = useState("");
  const { configured, user } = useLearning(), router = useRouter();
  useEffect(() => { if (new URLSearchParams(window.location.search).get("error") === "confirmation") setError("That confirmation link could not be verified. Try signing in, or request a new sign-up confirmation."); }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const client = browserSupabase(); if (!client) return;
    const form = new FormData(event.currentTarget), email = String(form.get("email")).trim(), password = String(form.get("password"));
    setPending(true); setError(""); setMessage("");
    try {
      if (mode === "sign-up") {
        const { data, error } = await client.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin + "/auth/callback" } });
        if (error) throw error;
        if (data.session) { router.push("/progress"); router.refresh(); }
        else setMessage("Check your email to confirm your account. Your guest progress will be saved to your account after you sign in.");
      } else {
        const { error } = await client.auth.signInWithPassword({ email, password });
        if (error) throw error;
        router.push("/progress"); router.refresh();
      }
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Sign-in is unavailable. Please try again."); }
    finally { setPending(false); }
  }
  return <div className="auth-layout"><h1 className="sr-only">Account</h1>
    <section className="panel auth-panel">{!configured ? <><div className="activity-icon predict"><Icon name="user" size={25}/></div><h2>Continue learning as a guest</h2><p>Account sign-in isn’t available in this demo. Every lesson and challenge still works, and your progress stays in this browser.</p><Link className="button primary" href="/">Continue as a guest</Link><Link className="text-link" href="/progress">View my progress</Link></> : user ? <><h2>You’re signed in</h2><p>You’re signed in as {user.email}.</p><Link className="button primary" href="/progress">View my progress</Link></> : <><h2>{mode === "sign-in" ? "Sign in" : "Create an account"}</h2><p>{mode === "sign-in" ? "Sign in to save your progress across devices." : "Save your progress and continue learning on another device."}</p><form onSubmit={submit}><label>Email address<input name="email" type="email" autoComplete="email" placeholder="you@example.com" required maxLength={254}/></label><label>Password<input name="password" type="password" minLength={mode === "sign-up" ? 8 : 1} maxLength={128} autoComplete={mode === "sign-in" ? "current-password" : "new-password"} required placeholder={mode === "sign-up" ? "At least 8 characters" : "Your password"}/></label>{error && <p className="form-error" role="alert">{error}</p>}{message && <p className="form-success" role="status">{message}</p>}<button className="button primary" disabled={pending} type="submit">{pending ? "Please wait…" : mode === "sign-in" ? "Sign in" : "Create account"}</button></form><div className="auth-switch">{mode === "sign-in" ? "New here?" : "Already have an account?"}<button className="text-button" onClick={() => { setMode(mode === "sign-in" ? "sign-up" : "sign-in"); setError(""); setMessage(""); }}>{mode === "sign-in" ? "Create an account" : "Sign in"}</button></div><Link className="guest-link" href="/">Continue without an account</Link></>}</section></div>;
}
