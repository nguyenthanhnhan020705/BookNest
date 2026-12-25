import { z } from "zod";
import { IMPORTANCE_LABELS, NOTE_TYPE_LABELS, SOURCE_TYPE_LABELS, type NoteType, type SourceType } from "@/lib/labels";
import { idList, optionalId, optionalInt, optionalText, optionalUrl, requiredText, tagList } from "@/lib/validation";

const keysOf = <K extends string>(labels: Record<K, string>) => Object.keys(labels) as [K, ...K[]];
const MAX_IMPORTANCE = Object.keys(IMPORTANCE_LABELS).length;

export const noteSchema = z.object({
  title: requiredText(300, "Vui lòng nhập tiêu đề."),
  content: requiredText(100_000, "Vui lòng nhập nội dung."),
  type: z.enum(keysOf<NoteType>(NOTE_TYPE_LABELS), "Loại ghi chú không hợp lệ."),
  sourceType: z.enum(keysOf<SourceType>(SOURCE_TYPE_LABELS), "Nguồn không hợp lệ."),
  bookId: optionalId,
  sourceTitle: optionalText(300),
  sourceAuthor: optionalText(200),
  sourceUrl: optionalUrl,
  importance: optionalInt(1, MAX_IMPORTANCE, "Mức độ quan trọng không hợp lệ."),
  /** Topics and tags are left out by the form for now: a save without them keeps what the note already has. */
  topicIds: idList.unwrap().optional(),
  tags: tagList.unwrap().optional(),
});

export type NoteInput = z.input<typeof noteSchema>;
