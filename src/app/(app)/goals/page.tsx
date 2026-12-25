import { Check, Target, X } from "lucide-react";
import type { Metadata } from "next";
import { Badge, Card, EmptyState, PageHeader, ProgressBar } from "@/components/ui/display";
import { GoalActions, NewGoalButton, type GoalFormValues } from "@/features/goals/components";
import { ScheduleCard } from "@/features/goals/schedule-card";
import { getSchedule } from "@/features/goals/schedule-service";
import { listGoalsWithHistory, type GoalWithHistory } from "@/features/goals/service";
import { formatDate } from "@/lib/dates";
import { GOAL_STATUS_LABELS, GOAL_TYPE_LABELS, GOAL_UNITS, type GoalType } from "@/lib/labels";
import { getSettings, getToday, requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Mục tiêu đọc" };

const COUNTED: Record<GoalType, string> = {
  books_per_year: "Tính sách ở trạng thái Đã hoàn thành có ngày hoàn thành trong kỳ.",
  books_per_month: "Tính sách ở trạng thái Đã hoàn thành có ngày hoàn thành trong kỳ.",
  pages_per_month: "Tính các trang được đọc lần đầu; đọc lại trang cũ không cộng thêm.",
  pages_per_day: "Tính các trang được đọc lần đầu; đọc lại trang cũ không cộng thêm.",
  minutes_per_day: "Tính tổng thời lượng của các phiên đọc có ghi số phút.",
  days_per_week: "Tính số ngày có ít nhất một phiên đọc, tuần bắt đầu từ thứ Hai.",
};

const range = (start: string, end: string) =>
  start === end ? formatDate(start) : `${formatDate(start)} – ${formatDate(end)}`;

function GoalCard({ goal, today }: { goal: GoalWithHistory; today: string }) {
  const unit = GOAL_UNITS[goal.type];
  const expired = goal.endsOn !== null && goal.endsOn < today;
  const finished = goal.status === "ended" || expired;
  const upcoming = !finished && goal.startsOn > today;
  return (
    <Card className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="text-lg font-semibold">{GOAL_TYPE_LABELS[goal.type]}</h3>
        <div className="flex flex-wrap gap-1">
          {goal.achieved && <Badge tone="accent"><Check aria-hidden className="size-3" />Đã đạt</Badge>}
          {!goal.achieved && finished && <Badge tone="clay"><X aria-hidden className="size-3" />Chưa đạt</Badge>}
          <Badge>{upcoming ? "Sắp bắt đầu" : finished ? GOAL_STATUS_LABELS.ended : GOAL_STATUS_LABELS[goal.status]}</Badge>
        </div>
      </div>
      <p><span className="text-2xl font-semibold tabular-nums">{goal.current}</span> / {goal.target} {unit}</p>
      <ProgressBar value={goal.percent} label={`Tiến độ: ${GOAL_TYPE_LABELS[goal.type]}`} />
      <div className="space-y-1 text-sm text-muted">
        <p>{finished ? "Kỳ cuối" : "Kỳ đang tính"}: {range(goal.periodStart, goal.periodEnd)}</p>
        <p>{COUNTED[goal.type]}</p>
        <p>Thời hạn: từ {formatDate(goal.startsOn)}{goal.endsOn ? ` đến ${formatDate(goal.endsOn)}` : ", không giới hạn"}</p>
      </div>
      {goal.history.length > 0 && (
        <details>
          <summary className="min-h-9 content-center text-sm font-medium">Các kỳ trước</summary>
          <p className="text-sm text-muted">So với mức mục tiêu hiện tại, tính cả thời gian tạm dừng.</p>
          <ul className="mt-1 divide-y divide-line text-sm">
            {goal.history.map((period) => (
              <li key={period.start} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>{range(period.start, period.end)}</span>
                <span className="flex items-center gap-2 tabular-nums">
                  {period.current}/{goal.target} {unit}
                  <Badge tone={period.achieved ? "accent" : "neutral"}>{period.achieved ? "Đạt" : "Chưa đạt"}</Badge>
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
      <GoalActions
        id={goal.id} status={goal.status} expired={expired}
        values={{ type: goal.type, target: String(goal.target), startsOn: goal.startsOn, endsOn: goal.endsOn ?? "" }}
      />
    </Card>
  );
}

export default async function GoalsPage() {
  const user = await requireUser();
  const [settings, today] = await Promise.all([getSettings(user.id), getToday(user.id)]);
  const [goals, schedule] = await Promise.all([listGoalsWithHistory(user.id, today), getSchedule(user.id)]);
  const initial: Omit<GoalFormValues, "startsOn"> = {
    type: settings.defaultGoalType ?? "books_per_year",
    target: settings.defaultGoalTarget ? String(settings.defaultGoalTarget) : "",
    endsOn: "",
  };
  const isFinished = (goal: GoalWithHistory) => goal.status === "ended" || (goal.endsOn !== null && goal.endsOn < today);
  const finished = goals.filter(isFinished);
  const groups = [
    { title: "Đang thực hiện", items: goals.filter((g) => !isFinished(g) && g.status === "active") },
    { title: "Tạm dừng", items: goals.filter((g) => !isFinished(g) && g.status === "paused") },
    { title: "Đã kết thúc, đạt", items: finished.filter((g) => g.achieved) },
    { title: "Đã kết thúc, chưa đạt", items: finished.filter((g) => !g.achieved) },
  ].filter((group) => group.items.length > 0);

  return (
    <>
      <PageHeader
        title="Mục tiêu đọc" description="Tiến độ được tính từ sách và phiên đọc bạn đã ghi."
        actions={<NewGoalButton initial={initial} today={today} />}
      />
      {goals.length === 0 && (
        <EmptyState
          icon={Target} title="Bạn chưa đặt mục tiêu nào"
          description="Chọn một mục tiêu vừa sức, ví dụ số trang mỗi ngày hoặc số sách trong năm."
          action={<NewGoalButton initial={initial} today={today} />}
        />
      )}
      <div className="space-y-8">
        {groups.map((group) => (
          <section key={group.title}>
            <h2 className="mb-3 text-xl font-semibold">{group.title}</h2>
            <div className="grid items-start gap-4 md:grid-cols-2">
              {group.items.map((goal) => <GoalCard key={goal.id} goal={goal} today={today} />)}
            </div>
          </section>
        ))}
      </div>
      <div className="mt-8"><ScheduleCard schedule={schedule} /></div>
    </>
  );
}
