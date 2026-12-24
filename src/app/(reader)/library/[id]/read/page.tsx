import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { loadBook } from "@/features/books/load";
import { Reader } from "@/features/reader/reader";
import { getBookFile } from "@/features/reader/service";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `Đọc ${(await loadBook((await params).id)).book.title}` };
}

export default async function ReadPage({ params }: Props) {
  const { user, book } = await loadBook((await params).id);
  const file = await getBookFile(user.id, book.id);
  if (!file) redirect(`/library/${book.id}`);
  return <Reader key={file.id} book={{ id: book.id, title: book.title }} file={file} />;
}
