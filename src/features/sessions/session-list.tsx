import Link from "next/link";
import type { BookOption } from "@/features/books/options";
import { formatDate } from "@/lib/dates";
import type { SessionWithBook } from "./service";
import { SessionActions } from "./session-dialog";

export function SessionList({ sessions, books, today, showBook }: {
  sessions: SessionWithBook[]; books: BookOption[]; today: string; showBook?: boolean;
}) {
  return (
    <ul className="divide-y divide-line">
      {sessions.map((session) => (
        <li key={session.id} className="flex items-start justify-between gap-3 py-3">
          <div className="min-w-0 [overflow-wrap:anywhere]">
            {showBook && (
              <Link href={`/library/${session.bookId}`} className="font-medium text-accent hover:underline">{session.bookTitle}</Link>
            )}
            <p className="text-sm">
              <span className="text-muted">{formatDate(session.readOn)}</span>
              {" · "}Trang {session.startPage}–{session.endPage} ({session.endPage - session.startPage + 1} trang)
              {session.minutes && ` · ${session.minutes} phút`}
            </p>
            {session.note && <p className="mt-1 whitespace-pre-line text-sm text-muted">{session.note}</p>}
          </div>
          <SessionActions session={session} books={books} today={today} />
        </li>
      ))}
    </ul>
  );
}
