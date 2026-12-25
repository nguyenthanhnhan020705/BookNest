import { BookOpen, Pencil } from "lucide-react";
import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";
import { Card, PageHeader } from "@/components/ui/display";
import { DeleteHighlightButton } from "@/features/highlights/delete-button";
import { Attribution, FavoriteToggle } from "@/features/highlights/highlight-parts";
import { orNotFound } from "@/features/highlights/load";
import { getHighlight } from "@/features/highlights/service";
import { getBookFile } from "@/features/reader/service";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Trích dẫn" };

export default async function HighlightPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const highlight = await orNotFound(getHighlight(user.id, (await params).id));
  const canRead = highlight.bookId !== null && await getBookFile(user.id, highlight.bookId) !== null;
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Trích dẫn"
        actions={
          <>
            {canRead && <ButtonLink href={`/library/${highlight.bookId}/read`}><BookOpen aria-hidden className="size-4" />Đọc tiếp</ButtonLink>}
            <FavoriteToggle highlight={highlight} />
            <ButtonLink variant="secondary" href={`/highlights/${highlight.id}/edit`}><Pencil aria-hidden className="size-4" />Sửa</ButtonLink>
            <DeleteHighlightButton id={highlight.id} bookId={highlight.bookId} />
          </>
        }
      />
      <div className="space-y-5">
        <Card className="space-y-4">
          <blockquote className="whitespace-pre-wrap border-l-4 border-clay pl-4 font-serif text-xl leading-relaxed [overflow-wrap:anywhere]">
            {highlight.quote}
          </blockquote>
          <Attribution highlight={highlight} />
        </Card>
        <Card>
          <h2 className="mb-2 text-lg font-semibold">Suy nghĩ của tôi</h2>
          {highlight.comment
            ? <p className="whitespace-pre-wrap leading-relaxed [overflow-wrap:anywhere]">{highlight.comment}</p>
            : <p className="text-muted">Bạn chưa viết suy nghĩ về trích dẫn này.</p>}
        </Card>
      </div>
    </div>
  );
}
