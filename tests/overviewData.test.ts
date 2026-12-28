import { describe, expect, it } from "vitest";
import { relativeDay, waitingTime, weeklyActivity, windowAround } from "../src/features/overview/overviewData";

const now = new Date(2026, 11, 27, 18, 0);
const done = (month: number, day: number, hour = 12) => ({ status: "completed" as const, completedAt: new Date(2026, month - 1, day, hour).toISOString() });

describe("overview calculations", () => {
  it("groups completed lessons by local calendar day and compares with the week before", () => {
    const result = weeklyActivity([done(12, 27, 0), done(12, 27, 17), done(12, 21, 23), done(12, 20, 23), done(12, 14), done(12, 13),
      { status: "in_progress", completedAt: null }, { status: "completed", completedAt: null }, { status: "completed", completedAt: "broken" }], now);
    expect(result.days.map((day) => day.count)).toEqual([1, 0, 0, 0, 0, 0, 2]);
    expect(result.days[6].today).toBe(true);
    expect(result.total).toBe(3);
    expect(result.previous).toBe(2);
  });

  it("names nearby days and marks work as late after two days", () => {
    expect(relativeDay(new Date(2026, 11, 27, 23), now)).toBe("Сегодня");
    expect(relativeDay(new Date(2026, 11, 28, 1), now)).toBe("Завтра");
    expect(relativeDay(new Date(2026, 11, 29, 9), now)).toBe("Вторник");
    expect(relativeDay(new Date(2027, 0, 12, 9), now)).toBe("12 января");
    expect(waitingTime(new Date(2026, 11, 27, 13).toISOString(), now)).toEqual({ label: "5 ч", late: false });
    expect(waitingTime(new Date(2026, 11, 25, 18).toISOString(), now)).toEqual({ label: "2 дн.", late: true });
  });

  it("keeps the next lesson visible in a long course", () => {
    const lessons = Array.from({ length: 12 }, (_, index) => index);
    expect(windowAround(lessons, 0, 5)).toEqual([0, 1, 2, 3, 4]);
    expect(windowAround(lessons, 8, 5)).toEqual([6, 7, 8, 9, 10]);
    expect(windowAround(lessons, 11, 5)).toEqual([7, 8, 9, 10, 11]);
    expect(windowAround([1, 2], 1, 5)).toEqual([1, 2]);
  });
});
