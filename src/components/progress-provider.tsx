"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { challengeIds } from "@/lib/catalog";
import { GUEST_KEY, userKey, mergeAttempts, parseAttempts, type Attempt } from "@/lib/progress";
import { browserSupabase } from "@/lib/supabase/client";

type SyncState = "local" | "syncing" | "synced" | "error";
interface LearningContext {
  attempts: Attempt[]; ready: boolean; user: User | null; configured: boolean; syncState: SyncState; storageWarning: boolean;
  recordAttempt: (challengeId: string, correct: boolean) => void; sync: () => Promise<void>; signOut: () => Promise<void>;
}
const Context = createContext<LearningContext | null>(null);
const read = (key: string) => { try { return parseAttempts(localStorage.getItem(key), challengeIds); } catch { return []; } };
export function ProgressProvider({ children }: { children: ReactNode }) {
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [syncState, setSyncState] = useState<SyncState>("local");
  const [storageWarning, setStorageWarning] = useState(false);
  const userRef = useRef<User | null>(null);
  const attemptsRef = useRef<Attempt[]>([]);
  const requestVersion = useRef(0);
  const configured = Boolean(browserSupabase());
  const persist = useCallback((key: string, value: Attempt[]) => {
    try { localStorage.setItem(key, JSON.stringify(value)); setStorageWarning(false); }
    catch { setStorageWarning(true); }
  }, []);
  const publish = useCallback((value: Attempt[]) => { attemptsRef.current = value; setAttempts(value); }, []);
  const syncUser = useCallback(async (activeUser: User) => {
    const client = browserSupabase();
    if (!client || userRef.current?.id !== activeUser.id) return;
    const version = ++requestVersion.current;
    const current = () => userRef.current?.id === activeUser.id && version === requestVersion.current;
    setSyncState("syncing");
    try {
      const { data, error } = await client.from("challenge_attempts").select("id,challenge_id,correct,created_at").eq("user_id", activeUser.id);
      if (error) throw error;
      if (!current()) return;
      const remote: Attempt[] = (data ?? []).map(row => ({ id: row.id, challengeId: row.challenge_id, correct: row.correct, createdAt: row.created_at }));
      const guest = read(GUEST_KEY);
      const merged = mergeAttempts(remote, read(userKey(activeUser.id)), attemptsRef.current, guest);
      publish(merged); persist(userKey(activeUser.id), merged);
      if (merged.length) {
        const { error: saveError } = await client.from("challenge_attempts").upsert(merged.map(attempt => ({
          id: attempt.id, user_id: activeUser.id, challenge_id: attempt.challengeId, correct: attempt.correct, created_at: attempt.createdAt
        })), { onConflict: "id", ignoreDuplicates: true });
        if (saveError) throw saveError;
      }
      if (!current()) return;
      // Transfer only guest events confirmed in this sync; preserve attempts made while it was running.
      const transferred = new Set(merged.map(attempt => attempt.id));
      persist(GUEST_KEY, read(GUEST_KEY).filter(attempt => !transferred.has(attempt.id)));
      const final = mergeAttempts(merged, attemptsRef.current);
      publish(final); persist(userKey(activeUser.id), final);
      setSyncState("synced");
    } catch { if (current()) setSyncState("error"); }
  }, [persist, publish]);

  useEffect(() => {
    let mounted = true;
    const client = browserSupabase();
    publish(read(GUEST_KEY)); setReady(true);
    const changeUser = (nextUser: User | null) => {
      if (!mounted) return;
      const changed = userRef.current?.id !== nextUser?.id;
      userRef.current = nextUser; setUser(nextUser);
      if (!nextUser) { ++requestVersion.current; publish(read(GUEST_KEY)); setSyncState("local"); return; }
      if (changed) publish(mergeAttempts(read(userKey(nextUser.id)), read(GUEST_KEY)));
      void syncUser(nextUser);
    };
    if (!client) return () => { mounted = false; };
    void client.auth.getUser().then(({ data }) => changeUser(data.user)).catch(() => { if (mounted) setSyncState("local"); });
    const { data: listener } = client.auth.onAuthStateChange((_event, session) => {
      // Defer data requests until the auth client's internal lock has been released.
      setTimeout(() => changeUser(session?.user ?? null), 0);
    });
    return () => { mounted = false; listener.subscription.unsubscribe(); };
  }, [publish, syncUser]);

  const recordAttempt = useCallback((challengeId: string, correct: boolean) => {
    if (!challengeIds.includes(challengeId)) return;
    const event: Attempt = { id: crypto.randomUUID(), challengeId, correct, createdAt: new Date().toISOString() };
    const merged = mergeAttempts(attemptsRef.current, [event]);
    publish(merged);
    const activeUser = userRef.current;
    persist(activeUser ? userKey(activeUser.id) : GUEST_KEY, merged);
    if (activeUser) void syncUser(activeUser);
  }, [persist, publish, syncUser]);
  const sync = useCallback(async () => { if (userRef.current) await syncUser(userRef.current); }, [syncUser]);
  const signOut = useCallback(async () => {
    const client = browserSupabase();
    if (!client) return;
    const { error } = await client.auth.signOut();
    if (error) throw error;
    ++requestVersion.current; userRef.current = null; setUser(null); publish(read(GUEST_KEY)); setSyncState("local");
  }, [publish]);
  return <Context.Provider value={{ attempts, ready, user, configured, syncState, storageWarning, recordAttempt, sync, signOut }}>{children}</Context.Provider>;
}
export function useLearning() {
  const context = useContext(Context);
  if (!context) throw new Error("Learning state needs its provider.");
  return context;
}
