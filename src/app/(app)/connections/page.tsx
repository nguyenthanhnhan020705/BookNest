import { ArrowLeftRight, List, Share2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import { Card, EmptyState, PageHeader } from "@/components/ui/display";
import { Pagination } from "@/components/ui/pagination";
import { Graph } from "@/features/links/graph";
import { LinkActions } from "@/features/links/link-controls";
import { getGraph, GRAPH_LIMIT, listLinks, type NoteRef } from "@/features/links/service";
import { NOTE_TYPE_LABELS } from "@/lib/labels";
import { first, parsePage, type SearchParams } from "@/lib/paging";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Kết nối tri thức" };

function NoteLink({ note }: { note: NoteRef }) {
  return (
    <div className="min-w-0 flex-1">
      <Link href={`/vault/${note.id}`} className="font-medium text-accent underline [overflow-wrap:anywhere]">{note.title}</Link>
      <p className="text-xs text-muted">{NOTE_TYPE_LABELS[note.type]}</p>
    </div>
  );
}

async function GraphView({ userId }: { userId: string }) {
  const graph = await getGraph(userId);
  return (
    <>
      <p className="mb-3 text-sm text-muted">
        {graph.linkedNotes > GRAPH_LIMIT
          ? `Đồ thị chỉ hiện ${GRAPH_LIMIT} ghi chú có nhiều liên kết nhất trong ${graph.linkedNotes} ghi chú đã kết nối. Xem dạng danh sách để thấy tất cả.`
          : `${graph.linkedNotes} ghi chú đã kết nối (đồ thị hiện tối đa ${GRAPH_LIMIT}). Chọn một điểm để mở ghi chú.`}
      </p>
      <Graph graph={graph} />
    </>
  );
}

export default async function ConnectionsPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  const params = await searchParams;
  const showGraph = first(params.view) === "graph";
  const links = await listLinks(user.id, parsePage(params.page));

  return (
    <>
      <PageHeader
        title="Kết nối tri thức" description="Các ghi chú bạn đã nối với nhau và lý do của từng mối liên hệ."
        actions={links.total > 0 && (
          <>
            <ButtonLink href="/connections" variant={showGraph ? "secondary" : "primary"} aria-current={showGraph ? undefined : "page"}>
              <List aria-hidden className="size-4" />Danh sách
            </ButtonLink>
            <ButtonLink href="/connections?view=graph" variant={showGraph ? "primary" : "secondary"} aria-current={showGraph ? "page" : undefined}>
              <Share2 aria-hidden className="size-4" />Đồ thị
            </ButtonLink>
          </>
        )}
      />
      {links.total === 0 && (
        <EmptyState
          icon={Share2} title="Chưa có kết nối nào" action={<ButtonLink href="/vault">Mở kho tri thức</ButtonLink>}
          description="Mở một ghi chú rồi chọn “Thêm liên kết” để nối nó với ghi chú khác."
        />
      )}
      {links.total > 0 && showGraph && <GraphView userId={user.id} />}
      {links.total > 0 && !showGraph && (
        <>
          <ul className="space-y-3">
            {links.items.map((link) => (
              <li key={link.id}>
                <Card className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
                      <NoteLink note={link.a} />
                      <ArrowLeftRight aria-label="liên kết với" className="size-4 shrink-0 text-muted" />
                      <NoteLink note={link.b} />
                    </div>
                    {link.reason && <p className="mt-3 whitespace-pre-line text-sm [overflow-wrap:anywhere]">{link.reason}</p>}
                  </div>
                  <LinkActions linkId={link.id} reason={link.reason} title={`${link.a.title} và ${link.b.title}`} />
                </Card>
              </li>
            ))}
          </ul>
          <Pagination page={links.page} pageCount={links.pageCount} />
        </>
      )}
    </>
  );
}
