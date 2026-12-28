import { useCallback, useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import type { CalendarEntry, CompletedLesson, Submission } from "./overviewData";

type Feed<T> = { items: T[]; state: "loading" | "ready" | "failed" };
type Page<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;
const loading = { items: [], state: "loading" as const };
const failed = { items: [], state: "failed" as const };
const pageSize = 1000;

async function readAll<T>(query: (from: number, to: number) => Page<T>) {
  const rows: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await query(from, from + pageSize - 1);
    if (error) throw new Error(error.message);
    rows.push(...(data ?? []));
    if ((data?.length ?? 0) < pageSize) return rows;
  }
}

function client() {
  if (!supabase) throw new Error("Supabase is not configured");
  return supabase;
}

const readEvents = async () => {
  const { data, error } = await client().from("calendar_events").select("id,title,start_at,end_at,audience,course_id")
    .gte("end_at", new Date().toISOString()).order("start_at").limit(100);
  if (error) throw new Error(error.message);
  return (data ?? []) as CalendarEntry[];
};

const readPending = async () => {
  const [submissions, replies] = await Promise.all([
    readAll<Submission>((from, to) => client().from("course_assignment_submissions").select("id,student_name,course_id,lesson_id,updated_at").order("id").range(from, to)),
    readAll<{ submission_id: string }>((from, to) => client().from("course_assignment_replies").select("submission_id").order("submission_id").range(from, to)),
  ]);
  const answered = new Set(replies.map((reply) => reply.submission_id));
  return submissions.filter((submission) => !answered.has(submission.id)).sort((a, b) => Date.parse(a.updated_at) - Date.parse(b.updated_at));
};

const readCompleted = async () => {
  const rows = await readAll<{ completed_at: string | null }>((from, to) => client().from("course_lesson_progress").select("completed_at")
    .eq("status", "completed").order("user_id").order("course_id").order("lesson_id").range(from, to));
  return rows.map((row): CompletedLesson => ({ status: "completed", completedAt: row.completed_at }));
};

/** Reads existing tables under the viewer's own access rules; every figure is derived in the browser. */
export function useOverviewFeed(staff: boolean) {
  const [events, setEvents] = useState<Feed<CalendarEntry>>(loading);
  const [pending, setPending] = useState<Feed<Submission>>(loading);
  const [completed, setCompleted] = useState<Feed<CompletedLesson>>(loading);
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => {
    setEvents(loading);
    setPending(loading);
    setCompleted(loading);
    setAttempt((value) => value + 1);
  }, []);

  useEffect(() => {
    let active = true;
    const run = async <T,>(read: () => Promise<T[]>, apply: (feed: Feed<T>) => void) => {
      try {
        const items = await read();
        if (active) apply({ items, state: "ready" });
      } catch {
        if (active) apply(failed);
      }
    };
    void run(readEvents, setEvents);
    if (staff) {
      void run(readPending, setPending);
      void run(readCompleted, setCompleted);
    }
    return () => { active = false; };
  }, [attempt, staff]);

  return { events, pending, completed, retry };
}
