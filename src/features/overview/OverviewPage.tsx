import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../auth/AuthProvider";
import { PageState } from "../../components/PageState";
import { useCourses } from "../courses/CourseProvider";
import { CourseCover, CourseCardInfo } from "../courses/CourseCard";
import "../../styles/overview.css";
import "../../styles/dashboard.css";
import { StudentOverview } from "./StudentOverview";
import { ActivityChart, ArrowIcon, EventList, SectionHeading } from "./OverviewWidgets";
import { upcomingEvents, waitingTime, weeklyActivity, type Submission } from "./overviewData";
import { useOverviewFeed } from "./useOverviewFeed";

type DashboardStats = { studentCount: number; activeUsers30d: number; groupCount: number; enrollmentCount: number };
type OrganizationResult = { token: string; stats: DashboardStats | null; failed: boolean };
const number = new Intl.NumberFormat("ru-RU");
const plural = new Intl.PluralRules("ru-RU");
const counted = (value: number, one: string, few: string, many: string) =>
  `${number.format(value)} ${plural.select(value) === "one" ? one : plural.select(value) === "few" ? few : many}`;

function LoadingRows({ label }: { label: string }) {
  return <div className="overviewLoading" role="status" aria-label={label} aria-busy="true">
    {[0, 1, 2].map((row) => <div key={row} aria-hidden="true"><span className="overviewSkeleton" /><span className="overviewSkeleton" /></div>)}
  </div>;
}

export function OverviewPage({ go }: { go: (page: "courses") => void }) {
  const { canEditCourses } = useAuth();
  return canEditCourses ? <StaffOverview go={go} /> : <StudentOverview go={go} />;
}

function StaffOverview({ go }: { go: (page: "courses") => void }) {
  const navigate = useNavigate();
  const { displayName, session, isAdmin } = useAuth();
  const { courses, loading, loadError, reload, createCourse } = useCourses();
  const { events, pending, completed, retry } = useOverviewFeed(true);
  const [result, setResult] = useState<OrganizationResult | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [artReady, setArtReady] = useState(false);
  const accessToken = session?.access_token;
  const organization = accessToken && result?.token === accessToken ? result.stats : null;
  const organizationFailed = !accessToken || (result?.token === accessToken && result.failed);
  const organizationLoading = !organization && !organizationFailed;

  useEffect(() => {
    if (!accessToken) return;
    const controller = new AbortController();
    void fetch("/api/dashboard", { headers: { Authorization: `Bearer ${accessToken}` }, signal: controller.signal })
      .then(async (response) => {
        if (!response.ok || !response.headers.get("content-type")?.includes("application/json")) throw new Error("Dashboard unavailable");
        const payload = await response.json() as { stats?: DashboardStats };
        if (!payload.stats || ![payload.stats.studentCount, payload.stats.activeUsers30d, payload.stats.groupCount, payload.stats.enrollmentCount].every((value) => Number.isFinite(value) && value >= 0)) throw new Error("Invalid dashboard data");
        if (!controller.signal.aborted) setResult({ token: accessToken, stats: payload.stats, failed: false });
      }).catch(() => {
        if (!controller.signal.aborted) setResult({ token: accessToken, stats: null, failed: true });
      });
    return () => controller.abort();
  }, [accessToken, attempt]);

  const recent = useMemo(() => courses.map((course) => {
    const lessons = course.modules.flatMap((module) => module.lessons);
    const filled = lessons.filter((lesson) => lesson.blocks.length > 0).length;
    return { course, lessons: lessons.length, percent: lessons.length ? Math.round(filled / lessons.length * 100) : 0 };
  }).sort((a, b) => new Date(b.course.updatedAt).getTime() - new Date(a.course.updatedAt).getTime()).slice(0, 3), [courses]);
  const now = new Date();
  const activity = weeklyActivity(completed.items, now);
  const completedLessons = completed.items.length;
  const activityBusy = completed.state === "loading";
  const activityUnavailable = completed.state === "failed";
  const published = courses.filter((course) => course.status === "published").length;
  const greeting = now.getHours() < 12 ? "Доброе утро" : now.getHours() < 18 ? "Добрый день" : "Добрый вечер";
  const upcoming = upcomingEvents(events.items, now);
  const todayEvent = upcoming.find((event) => new Date(event.start_at).toDateString() === now.toDateString());
  const lessonTitle = (courseId: string, lessonId: string) => courses.find((course) => course.id === courseId)?.modules.flatMap((module) => module.lessons).find((lesson) => lesson.id === lessonId)?.title || "Урок";
  const create = () => { const course = createCourse(); navigate(`/courses/editor?course=${encodeURIComponent(course.id)}`); };
  const waiting = pending.items.length;
  const difference = activity.total - activity.previous;
  const activeShare = organization?.studentCount ? Math.min(100, Math.round(organization.activeUsers30d / organization.studentCount * 100)) : 0;
  // The review page is open to administrators only; mentors answer inside the lesson.
  const reviewPath = (work: Submission) => isAdmin ? "/assignments" : `/courses/learn?course=${encodeURIComponent(work.course_id)}&lesson=${encodeURIComponent(work.lesson_id)}`;
  const agendaLoading = pending.state === "loading" || events.state === "loading";
  const agendaKnown = pending.state === "ready" && events.state === "ready";
  const eventStarted = todayEvent ? new Date(todayEvent.start_at) <= now : false;
  const agenda = agendaLoading ? "Собираем дела на сегодня…" : !waiting && !todayEvent
    ? agendaKnown ? "Все работы проверены, занятий на сегодня больше нет. Хорошее время для нового урока." : "Не все дела на сегодня удалось загрузить. Курсы и ученики — ниже."
    : <>{waiting > 0 && <>{plural.select(waiting) === "one" ? "Ждёт" : "Ждут"} проверки <b>{counted(waiting, "работа", "работы", "работ")}</b></>}
      {todayEvent && (eventStarted ? <>{waiting > 0 ? ", сейчас" : "Сейчас"} идёт «{todayEvent.title}»</>
        : <>{waiting > 0 ? ", а в " : "Сегодня в "}<b>{new Intl.DateTimeFormat("ru-RU", { hour: "2-digit", minute: "2-digit" }).format(new Date(todayEvent.start_at))}</b> начнётся «{todayEvent.title}»</>)}.</>;

  return <main className="content overviewPage dashPage">
    <section className="dashHero" aria-label="Главное на сегодня">
      <div className="dashHeroCopy">
        <h1>{greeting}, {displayName.trim().split(/\s+/)[0]}<span aria-hidden="true">.</span></h1>
        <p>{agenda}</p>
        <div className="dashHeroActions">
          {waiting > 0 && <Link className="overviewPrimary dashLime" to={reviewPath(pending.items[0])}>Проверить работы <ArrowIcon /></Link>}
          <button className={`overviewPrimary ${waiting > 0 || agendaLoading ? "dashGhost" : "dashLime"}`} onClick={create}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 4v12M4 10h12" /></svg>Создать курс</button>
        </div>
      </div>
      <img className={artReady ? "dashHeroArt dashHeroArtReady" : "dashHeroArt"} src="/overview/learning-studio.png" width="1254" height="1254" alt="" fetchPriority="high" onLoad={() => setArtReady(true)} />
    </section>

    {loadError && !loading ? <PageState title="Не удалось загрузить обзор" description={loadError} action={<button className="overviewPrimary" onClick={reload}>Попробовать снова</button>} /> : <>
      <dl className="dashStats" aria-label="Показатели платформы">
        <div className="dashStat" data-tone="lime" aria-busy={organizationLoading}><dt>Ученики</dt><dd><strong>{organization ? number.format(organization.studentCount) : organizationLoading ? "…" : "—"}</strong><span className="dashShare" aria-hidden="true"><i style={{ width: `${activeShare}%` }} /></span><small>{organization ? `${number.format(organization.activeUsers30d)} активны за 30 дней` : organizationLoading ? "Загружаем данные…" : "Данные недоступны"}</small></dd></div>
        <div className="dashStat" data-tone="ink" aria-busy={activityBusy}><dt>Пройдено уроков</dt><dd><strong>{activityBusy ? "…" : activityUnavailable ? "—" : number.format(completedLessons)}</strong><small>{activityUnavailable ? "Данные недоступны" : `${number.format(activity.total)} за последнюю неделю`}</small></dd></div>
        <div className="dashStat" aria-busy={loading}><dt>Опубликовано курсов</dt><dd><strong>{loading ? "…" : number.format(published)}</strong><small>из {number.format(courses.length)} в каталоге</small></dd></div>
        <div className="dashStat" aria-busy={organizationLoading}><dt>Учебные группы</dt><dd><strong>{organization ? number.format(organization.groupCount) : organizationLoading ? "…" : "—"}</strong><small>{organization ? counted(organization.enrollmentCount, "назначение", "назначения", "назначений") : "Данные недоступны"}</small></dd></div>
      </dl>
      {organizationFailed && <div className="overviewNotice" role="status"><span>Статистика учеников и групп временно недоступна.</span><button disabled={!accessToken} onClick={() => { setResult(null); setAttempt((value) => value + 1); }}>Повторить</button></div>}

      <div className="dashColumns">
        <section className="overviewPanel dashActivity" aria-label="Активность за неделю">
          <SectionHeading title="Активность за неделю" description="Завершённые уроки по дням" />
          {activityBusy ? <LoadingRows label="Загружаем активность" /> : activityUnavailable ? <div className="overviewEmpty"><p>Не удалось загрузить активность.</p><button className="overviewTextButton" onClick={retry}>Повторить</button></div> : <>
            <p className="dashActivityTotal"><strong>{number.format(activity.total)}</strong><span>{counted(activity.total, "урок", "урока", "уроков").replace(/^\S+\s/, "")} за 7 дней{difference !== 0 && <small>{difference > 0 ? `на ${number.format(difference)} больше, чем неделей раньше` : `на ${number.format(-difference)} меньше, чем неделей раньше`}</small>}</span></p>
            <ActivityChart days={activity.days} />
          </>}
        </section>

        <section className="overviewPanel dashPending" aria-label="Работы на проверке">
          <SectionHeading title="Ждут проверки" action={waiting > 0 ? <span className="dashCount">{number.format(waiting)}</span> : undefined} />
          {pending.state === "loading" ? <LoadingRows label="Загружаем работы" /> : pending.state === "failed" ? <div className="overviewEmpty"><p>Не удалось загрузить работы.</p><button className="overviewTextButton" onClick={retry}>Повторить</button></div> : waiting ? <>
            <ul className="dashPeople">{pending.items.slice(0, 4).map((work) => { const wait = waitingTime(work.updated_at, now); return <li key={work.id}><Link to={reviewPath(work)}>
              <span className="dashAvatar" aria-hidden="true">{work.student_name.trim().charAt(0).toUpperCase()}</span>
              <span className="dashPerson"><strong>{work.student_name}</strong><small>{lessonTitle(work.course_id, work.lesson_id)}</small></span>
              <span className="dashWait" data-late={wait.late || undefined}>{wait.label}</span>
            </Link></li>; })}</ul>
            {isAdmin && <Link className="overviewTextButton dashAll" to="/assignments">Все задания <ArrowIcon /></Link>}
          </> : <div className="overviewEmpty"><h3>Всё проверено</h3><p>Новые работы учеников появятся здесь.</p></div>}
        </section>
      </div>

      <section className="dashSchedule" aria-label="Ближайшие занятия">
        <SectionHeading title="Ближайшие занятия" action={<Link className="overviewTextButton" to="/calendar">Календарь <ArrowIcon /></Link>} />
        {events.state === "loading" ? <LoadingRows label="Загружаем календарь" /> : events.state === "failed" ? <div className="overviewEmpty"><p>Не удалось загрузить календарь.</p><button className="overviewTextButton" onClick={retry}>Повторить</button></div> : upcoming.length ? <EventList events={upcoming.slice(0, 3)} now={now} /> : <div className="overviewEmpty"><p>Занятий пока нет. Добавьте событие в календаре, и оно появится здесь.</p></div>}
      </section>

      <section className="overviewPanel overviewRecent" aria-label="Недавно обновлённые курсы">
        <SectionHeading title="Недавно обновлённые курсы" action={<button className="overviewTextButton" onClick={() => go("courses")}>Все курсы <ArrowIcon /></button>} />
        {loading ? <LoadingRows label="Загружаем курсы" /> : recent.length ? <ul className="courseGrid overviewCourseList">{recent.map((row) => <li key={row.course.id}>
          <Link className="courseCard overviewCourseLink" to={`/courses/editor?course=${encodeURIComponent(row.course.id)}`}>
            <CourseCover course={row.course} />
            <CourseCardInfo course={row.course}
              stats={<span>{counted(row.lessons, "урок", "урока", "уроков")} · {counted(row.course.students, "ученик", "ученика", "учеников")}</span>}
              progress={<div className="overviewCourseProgress"><span>Уроки с материалами<b>{row.percent}%</b></span><div className="overviewBar" aria-hidden="true"><span style={{ width: `${row.percent}%` }} /></div></div>}
              action={<span className="openCourseBtn">Редактировать курс</span>} />
          </Link>
        </li>)}</ul> : <div className="overviewEmpty"><h3>Начните с первого курса</h3><p>Созданные курсы будут появляться здесь после обновления.</p><button className="overviewTextButton" onClick={create}>Создать курс <ArrowIcon /></button></div>}
      </section>
    </>}
  </main>;
}
