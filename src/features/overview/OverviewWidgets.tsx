import type { CSSProperties, ReactNode } from "react";
import { Link } from "react-router-dom";
import { relativeDay, type ActivityDay, type CalendarEntry } from "./overviewData";

const weekday = new Intl.DateTimeFormat("ru-RU", { weekday: "short" });
const time = new Intl.DateTimeFormat("ru-RU", { hour: "2-digit", minute: "2-digit" });
const month = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long" });

export function ArrowIcon() {
  return <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12m-5-5 5 5-5 5" /></svg>;
}

export function SectionHeading({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return <header className="overviewSectionHeading"><div><h2>{title}</h2>{description && <p>{description}</p>}</div>{action}</header>;
}

export function ActivityChart({ days }: { days: ActivityDay[] }) {
  const max = Math.max(1, ...days.map((day) => day.count));
  return <ol className="dashBars">{days.map((day, index) => <li key={day.date.toISOString()} data-today={day.today || undefined} data-empty={!day.count || undefined}>
    <b>{day.count}</b>
    <span className="dashBarTrack" aria-hidden="true"><i style={{ height: `${day.count ? Math.max(8, day.count / max * 100) : 3}%`, "--bar": index } as CSSProperties} /></span>
    <span>{day.today ? "сегодня" : weekday.format(day.date)}</span>
  </li>)}</ol>;
}

export function EventList({ events, now }: { events: CalendarEntry[]; now: Date }) {
  return <ul className="dashEvents">{events.map((event) => {
    const start = new Date(event.start_at);
    return <li key={event.id}><Link to="/calendar" data-today={relativeDay(start, now) === "Сегодня" || undefined}>
      <span className="dashEventDate" aria-hidden="true">{start.getDate()}</span>
      <span><strong>{event.title}</strong><small>{relativeDay(start, now)}, {time.format(start)}</small></span>
      <time className="srOnly" dateTime={event.start_at}>{month.format(start)}</time>
    </Link></li>;
  })}</ul>;
}
