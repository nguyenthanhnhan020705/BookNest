import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/display";
import { listTagsWithUsage, listTopicsWithUsage } from "@/features/taxonomy/manage";
import { TagManager } from "@/features/taxonomy/tag-manager";
import { TopicManager } from "@/features/taxonomy/topic-manager";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Chủ đề & Thẻ" };

export default async function TopicsPage() {
  const user = await requireUser();
  const [topics, tags] = await Promise.all([listTopicsWithUsage(user.id), listTagsWithUsage(user.id)]);
  return (
    <>
      <PageHeader title="Chủ đề & Thẻ" description="Chủ đề phân loại sách và ghi chú. Thẻ đánh dấu ghi chú và trích dẫn." />
      <div className="space-y-10">
        <TopicManager topics={topics} />
        <TagManager tags={tags} />
      </div>
    </>
  );
}
