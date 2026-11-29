"use client";

import { useEffect, useRef, useState } from "react";
import { firstErrors } from "@/lib/api";

// Pause for a moment without freezing the page
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
// How long to keep checking for a saved item before saying "refresh"
const WAIT_LIMIT_MS = 8000;

// Adds items "optimistically" for an API that answers 202 Accepted (saves later)
// and doesn't return the new item:
//   1. add() shows each new item at once as a pending row
//   2. items are POSTed one at a time (stays under the rate limit)
//   3. the list is re-fetched until each item appears, then onConfirmed() gets the real items
//
// Options:
//   send(data)          POST one item (throws on error)
//   fetchLatest()       GET the current list from the API
//   isMatch(data, item) does this API item belong to this pending one?
//   knownIdsRef         ref to a Set of ids already on screen
//   onConfirmed(items)  called with real items once they appear
//
// Returns { pending, add, retry, dismiss }.
// Each pending entry: { tempId, data, status, error }
// status: "queued" | "sending" | "waiting" | "slow" | "error"
export function usePendingQueue({
  send,
  fetchLatest,
  isMatch,
  knownIdsRef,
  onConfirmed,
}) {
  const [pending, setPending] = useState([]);
  const pendingRef = useRef([]); // latest list, for the async loops (state is only for the screen)
  const queueRef = useRef([]); // entries waiting to be sent, in order
  const sendingRef = useRef(false);
  const checkingRef = useRef(false);
  const counterRef = useRef(0);
  const aliveRef = useRef(true); // false after leaving the page, stops the loops

  // Always use the latest options (they are new functions on every render)
  const optionsRef = useRef(null);
  useEffect(() => {
    optionsRef.current = { send, fetchLatest, isMatch, onConfirmed };
  });

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  // Change the pending list (keeps the ref and the on-screen state in step)
  function update(change) {
    pendingRef.current = change(pendingRef.current);
    setPending(pendingRef.current);
  }

  function setStatus(tempId, fields) {
    update((list) =>
      list.map((p) => (p.tempId === tempId ? { ...p, ...fields } : p)),
    );
  }

  // dataList: e.g. [{ label: "Write tests" }] or [{ content: "Looks good" }]
  function add(dataList) {
    const entries = dataList.map((data) => {
      counterRef.current += 1;
      return {
        tempId: `temp-${counterRef.current}`,
        data,
        status: "queued",
        error: "",
      };
    });
    update((list) => [...list, ...entries]);
    queueRef.current.push(...entries);
    sendQueue();
  }

  async function sendQueue() {
    if (sendingRef.current) return; // already running; it will pick up new entries
    sendingRef.current = true;
    try {
      while (queueRef.current.length > 0 && aliveRef.current) {
        const entry = queueRef.current.shift();
        setStatus(entry.tempId, { status: "sending", error: "" });
        try {
          await optionsRef.current.send(entry.data);
          setStatus(entry.tempId, {
            status: "waiting",
            waitingSince: Date.now(),
          });
          checkForNew();
        } catch (err) {
          const fieldErrors = err.errors ? firstErrors(err.errors) : {};
          setStatus(entry.tempId, {
            status: "error",
            error: Object.values(fieldErrors)[0] || err.message,
          });
        }
      }
    } finally {
      sendingRef.current = false;
    }
  }

  async function checkForNew() {
    if (checkingRef.current) return; // already running; it checks every waiting entry
    checkingRef.current = true;
    try {
      while (aliveRef.current) {
        let latest = null;
        try {
          latest = await optionsRef.current.fetchLatest();
        } catch {
          // Network hiccup: try again next round
        }

        if (latest && aliveRef.current) {
          const fresh = latest.filter(
            (item) => !knownIdsRef.current.has(item.id),
          );
          const confirmed = [];
          const confirmedTempIds = new Set();

          // Oldest pending first, so duplicates match in order
          for (const p of pendingRef.current) {
            if (p.status !== "waiting") continue;
            const index = fresh.findIndex((item) =>
              optionsRef.current.isMatch(p.data, item),
            );
            if (index === -1) continue;
            const [item] = fresh.splice(index, 1);
            knownIdsRef.current.add(item.id);
            confirmed.push(item);
            confirmedTempIds.add(p.tempId);
          }

          if (confirmed.length > 0) optionsRef.current.onConfirmed(confirmed);
          update((list) =>
            list
              .filter((p) => !confirmedTempIds.has(p.tempId))
              .map((p) =>
                p.status === "waiting" &&
                Date.now() - p.waitingSince > WAIT_LIMIT_MS
                  ? { ...p, status: "slow" }
                  : p,
              ),
          );
        }

        if (!pendingRef.current.some((p) => p.status === "waiting")) break;
        await wait(1000);
      }
    } finally {
      checkingRef.current = false;
    }
  }

  function retry(entry) {
    setStatus(entry.tempId, { status: "queued", error: "" });
    queueRef.current.push(entry);
    sendQueue();
  }

  function dismiss(entry) {
    update((list) => list.filter((p) => p.tempId !== entry.tempId));
  }

  return { pending, add, retry, dismiss };
}
