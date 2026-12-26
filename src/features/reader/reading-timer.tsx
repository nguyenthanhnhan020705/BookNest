"use client";

import { Pause, Play, Square } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { SessionForm } from "@/features/sessions/session-dialog";
import { todayIn } from "@/lib/dates";
import { EMPTY, formatElapsed, isGone, minutesToday, toDraft, type MinutesGoal } from "./timer";
import { useReadingTimer } from "./use-reading-timer";

/** Shows the reading time. It reaches progress and goals only through the session the user saves. */
export function ReadingTimer({ fileId, book, timezone, goal, firstPage, lastPage, ready, finishing, onFinishing }: {
  fileId: string; book: { id: string; totalPages: number | null }; timezone: string; goal: MinutesGoal | null;
  /** The pages on screen. */
  firstPage: number; lastPage: number;
  /** False while the book is opening or cannot be shown. */
  ready: boolean;
  finishing: boolean; onFinishing: (finishing: boolean) => void;
}) {
  const router = useRouter();
  const { reading, paused, setPaused, take } = useReadingTimer({ fileId, timezone, page: firstPage, enabled: ready && !finishing });
  /** The time the open form is about; another tab may add more meanwhile. */
  const [taken, setTaken] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  /** Survives closing the form to look something up in the book. */
  const [note, setNote] = useState("");
  /** Saved, and on the way to the book page. */
  const [leaving, setLeaving] = useState(false);
  const today = todayIn(timezone);
  const minutes = goal && minutesToday(goal, reading, today);

  function startOver() {
    take(taken);
    setNote("");
    setPaused(false);
    onFinishing(false);
  }

  /** `finishing` stays true, so the clock cannot run again before the reader is gone. */
  function leave() {
    setLeaving(true);
    take(taken);
    router.replace(`/library/${book.id}`);
  }

  return (
    <div className="order-last flex w-full items-center gap-2 text-sm short:order-none short:w-auto lg:order-none lg:w-auto">
      <span role="timer" aria-label="Thời gian đọc" className="min-w-14 text-center font-semibold tabular-nums">{formatElapsed(reading.ms)}</span>
      <Button variant="ghost" size="icon" disabled={!ready} aria-label={paused ? "Tiếp tục đồng hồ" : "Tạm dừng đồng hồ"} onClick={() => setPaused(!paused)}>
        {paused ? <Play aria-hidden className="size-4" /> : <Pause aria-hidden className="size-4" />}
      </Button>
      <Button variant="secondary" size="sm" disabled={!ready && reading.ms === 0} aria-label="Kết thúc đọc"
        onClick={() => { setTaken(reading); onFinishing(true); }}
      >
        <Square aria-hidden className="size-4" /><span className="hidden sm:inline">Kết thúc</span>
      </Button>
      {goal && minutes !== null && (
        <span className="ml-auto whitespace-nowrap text-muted lg:ml-0">
          {minutes >= goal.target ? `Đã đủ ${goal.target} phút` : `Hôm nay ${minutes}/${goal.target} phút`}
        </span>
      )}
      <Dialog open={finishing} onClose={() => { if (!saving && !leaving) onFinishing(false); }} title="Ghi phiên đọc">
        {leaving ? <p role="status" className="text-muted">Đang về trang sách…</p> : (
          <>
            {isGone(reading, taken) && (
              <p role="alert" className="mb-4 text-sm text-danger">Thời gian này đã được lưu hoặc bỏ ở tab khác. Lưu lần nữa sẽ bị tính hai lần.</p>
            )}
            <SessionForm
              today={today} book={book} draft={toDraft(taken, { today, page: lastPage, totalPages: book.totalPages })}
              note={note} onNoteChange={setNote} onPendingChange={setSaving} onDiscard={startOver} onSaved={leave}
            />
          </>
        )}
      </Dialog>
    </div>
  );
}
