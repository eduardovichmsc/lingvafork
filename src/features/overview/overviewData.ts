import type { CourseLessonProgress } from "../courses/CourseProvider";

export type CompletedLesson = Pick<CourseLessonProgress, "status"> & { completedAt?: string | null };
export type Submission = { id: string; student_name: string; course_id: string; lesson_id: string; updated_at: string };
export type CalendarEntry = { id: string; title: string; start_at: string; end_at: string; audience: "all" | "students" | "staff"; course_id: string | null };

const dayMs = 24 * 60 * 60 * 1000;
const startOfDay = (value: Date) => new Date(value.getFullYear(), value.getMonth(), value.getDate());
const dayDistance = (from: Date, to: Date) => Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / dayMs);

export type ActivityDay = { date: Date; count: number; today: boolean };

/** Completed lessons for the seven days ending today, plus the total of the seven days before. */
export function weeklyActivity(progress: CompletedLesson[], now: Date) {
  const days: ActivityDay[] = Array.from({ length: 7 }, (_, index) => ({
    date: new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6 + index), count: 0, today: index === 6,
  }));
  let previous = 0;
  for (const entry of progress) {
    if (entry.status !== "completed" || !entry.completedAt) continue;
    const completed = new Date(entry.completedAt);
    if (Number.isNaN(completed.getTime())) continue;
    const distance = dayDistance(completed, now);
    if (distance >= 0 && distance < 7) days[6 - distance].count += 1;
    else if (distance >= 7 && distance < 14) previous += 1;
  }
  return { days, total: days.reduce((sum, day) => sum + day.count, 0), previous };
}

export function relativeDay(date: Date, now: Date) {
  const distance = dayDistance(now, date);
  if (distance === 0) return "Сегодня";
  if (distance === 1) return "Завтра";
  if (distance >= 7) return new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long" }).format(date);
  return new Intl.DateTimeFormat("ru-RU", { weekday: "long" }).format(date).replace(/^./, (letter) => letter.toUpperCase());
}

export function waitingTime(from: string, now: Date) {
  const hours = Math.max(0, Math.floor((now.getTime() - new Date(from).getTime()) / 3_600_000));
  if (hours < 1) return { label: "только что", late: false };
  if (hours < 24) return { label: `${hours} ч`, late: false };
  return { label: `${Math.floor(hours / 24)} дн.`, late: hours >= 48 };
}

/** Events that have not finished yet. A student sees only events meant for students and for their own courses. */
export function upcomingEvents(events: CalendarEntry[], now: Date, enrolledCourseIds?: string[]) {
  return events.filter((event) => new Date(event.end_at) > now
    && (!enrolledCourseIds || (event.audience !== "staff" && (!event.course_id || enrolledCourseIds.includes(event.course_id)))))
    .sort((a, b) => Date.parse(a.start_at) - Date.parse(b.start_at));
}

/** Up to `size` neighbouring items that always include the item at `index`. */
export function windowAround<T>(items: T[], index: number, size: number) {
  const start = Math.max(0, Math.min(index - 2, items.length - size));
  return items.slice(start, start + size);
}
