"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useLearning } from "./progress-provider";
import { browserSupabase } from "@/lib/supabase/client";
import type { Json } from "@/lib/supabase/database";
import { circuitLibraryKey, mergeCircuitLibraries, parseCircuitDocument, readLibrary, type CircuitDocument, type LibraryEntry } from "@/lib/playground";

export function useCircuitLibrary() {
  const { user, configured } = useLearning();
  const scope = circuitLibraryKey(user?.id);
  const scopeRef = useRef(scope); scopeRef.current = scope;
  const entriesRef = useRef<LibraryEntry[]>([]);
  const [entries, setEntries] = useState<LibraryEntry[]>([]);
  const [loadedScope, setLoadedScope] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const persist = useCallback((key: string, next: LibraryEntry[]) => {
    if (scopeRef.current !== key) return false;
    entriesRef.current = next; setEntries(next);
    try { localStorage.setItem(key, JSON.stringify(next)); setStorageError(false); return true; }
    catch { setStorageError(true); return false; }
  }, []);
  const refresh = useCallback(async () => {
    const client = browserSupabase(), key = scope, activeUser = user;
    if (!client || !activeUser) return;
    try {
      const { data, error } = await client.from("saved_circuits").select("*").eq("user_id", activeUser.id).order("updated_at", { ascending: false });
      if (error) throw error;
      if (scopeRef.current !== key) return;
      const remote: LibraryEntry[] = [];
      for (const row of data ?? []) {
        try { remote.push({ document: parseCircuitDocument(row.document), cloudRevision: row.revision, pending: false }); } catch { /* Skip unsupported documents without executing their contents. */ }
      }
      persist(key, mergeCircuitLibraries(entriesRef.current, remote));
    } catch {
      if (scopeRef.current === key) setMessage("Account saving is unavailable. Your device copies are still available.");
    }
  }, [scope, user, persist]);
  useEffect(() => {
    let local: LibraryEntry[] = [], guest: LibraryEntry[] = [];
    try {
      local = readLibrary(localStorage.getItem(scope));
      if (user) guest = readLibrary(localStorage.getItem(circuitLibraryKey()));
    } catch { setStorageError(true); }
    const known = new Set(local.map(item => item.document.id));
    // Copy guests once by stable document ID. Retain guest originals until the user removes them.
    const imports = guest.filter(item => !known.has(item.document.id)).map(item => ({ ...item, cloudRevision: null, pending: true }));
    entriesRef.current = [...local, ...imports]; setEntries(entriesRef.current);
    setMessage(imports.length ? "Guest circuits are available here. Open and save them to add them to your account." : "");
    setBusy(false); setLoadedScope(scope);
    persist(scope, entriesRef.current);
    void refresh();
  }, [scope, user?.id, persist, refresh]);

  const save = async (value: CircuitDocument) => {
    const doc = parseCircuitDocument(value), key = scope, activeUser = user;
    const previous = entriesRef.current.find(item => item.document.id === doc.id);
    const pending: LibraryEntry = { document: doc, cloudRevision: previous?.cloudRevision ?? null, pending: true };
    const localSaved = persist(key, mergeCircuitLibraries([pending], entriesRef.current.filter(item => item.document.id !== doc.id)));
    if (!activeUser || !browserSupabase()) { setMessage(localSaved ? "Saved on this device." : "Your browser could not save this circuit. Download a copy before leaving."); return localSaved; }
    const client = browserSupabase()!;
    setBusy(true);
    try {
      const document = JSON.parse(JSON.stringify(doc)) as Json;
      const payload = { name: doc.title, document };
      const response = previous?.cloudRevision
        ? await client.from("saved_circuits").update(payload).eq("id", doc.id).eq("user_id", activeUser.id).eq("revision", previous.cloudRevision).select("*").maybeSingle()
        : await client.from("saved_circuits").insert({ ...payload, id: doc.id, user_id: activeUser.id }).select("*").single();
      if (scopeRef.current !== key) return false;
      if (response.error) {
        if (response.error.code === "23505") throw Error("This circuit changed on another device. Use Save copy to keep your changes.");
        throw Error(localSaved ? "Saved on this device. Account saving failed; select Save to retry." : "The circuit could not be saved. Download a copy before leaving.");
      }
      if (!response.data) throw Error("This circuit changed on another device. Use Save copy to keep your changes.");
      const saved: LibraryEntry = { document: doc, cloudRevision: response.data.revision, pending: false };
      persist(key, entriesRef.current.map(item => item.document.id === doc.id ? saved : item));
      setMessage("Saved to your account."); return true;
    } catch (error) {
      if (scopeRef.current === key) setMessage(error instanceof Error ? error.message : "Saved on this device. Account saving failed.");
      return localSaved;
    } finally { if (scopeRef.current === key) setBusy(false); }
  };
  const remove = async (id: string) => {
    const key = scope, activeUser = user, entry = entriesRef.current.find(item => item.document.id === id);
    setBusy(true);
    try {
      if (activeUser && entry?.cloudRevision) {
        const client = browserSupabase();
        if (!client) throw Error("Sign in again before removing this account circuit.");
        const { data, error } = await client.from("saved_circuits").delete().eq("id", id).eq("user_id", activeUser.id).eq("revision", entry.cloudRevision).select("id");
        if (error) throw Error("The circuit could not be deleted. Try again.");
        if (!data?.length) throw Error("This circuit changed on another device. Reopen your saved circuits before deleting.");
      }
      if (scopeRef.current !== key) return false;
      persist(key, entriesRef.current.filter(item => item.document.id !== id));
      setMessage("Circuit deleted."); return true;
    } catch (error) {
      if (scopeRef.current === key) setMessage(error instanceof Error ? error.message : "The circuit could not be deleted.");
      return false;
    } finally { if (scopeRef.current === key) setBusy(false); }
  };
  return { clearMessage: () => setMessage(""), entries: loadedScope === scope ? entries : [], ready: loadedScope === scope, scope, user, configured, busy, message, storageError, save, remove, refresh };
}
