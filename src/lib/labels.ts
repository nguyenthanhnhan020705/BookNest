import type { bookStatus, goalStatus, goalType, noteType, sourceType } from "@/db/schema";

type Values<T extends { enumValues: readonly string[] }> = T["enumValues"][number];
export type BookStatus = Values<typeof bookStatus>;
export type GoalType = Values<typeof goalType>;
export type GoalStatus = Values<typeof goalStatus>;
export type NoteType = Values<typeof noteType>;
export type SourceType = Values<typeof sourceType>;

export const BOOK_STATUS_LABELS: Record<BookStatus, string> = {
  want_to_read: "Muốn đọc",
  reading: "Đang đọc",
  completed: "Đã hoàn thành",
  paused: "Tạm dừng",
  dropped: "Đã ngừng đọc",
};

export const GOAL_TYPE_LABELS: Record<GoalType, string> = {
  books_per_year: "Số sách hoàn thành trong năm",
  books_per_month: "Số sách hoàn thành trong tháng",
  pages_per_month: "Số trang đọc trong tháng",
  pages_per_day: "Số trang đọc mỗi ngày",
  minutes_per_day: "Số phút đọc mỗi ngày",
  days_per_week: "Số ngày đọc trong tuần",
};

export const GOAL_UNITS: Record<GoalType, string> = {
  books_per_year: "cuốn",
  books_per_month: "cuốn",
  pages_per_month: "trang",
  pages_per_day: "trang",
  minutes_per_day: "phút",
  days_per_week: "ngày",
};

export const GOAL_STATUS_LABELS: Record<GoalStatus, string> = {
  active: "Đang thực hiện",
  paused: "Tạm dừng",
  ended: "Đã kết thúc",
};

/** 1 for Monday to 7 for Sunday, as in `weekdayOf`. */
export const WEEKDAY_LABELS: Record<number, string> = {
  1: "Thứ Hai", 2: "Thứ Ba", 3: "Thứ Tư", 4: "Thứ Năm", 5: "Thứ Sáu", 6: "Thứ Bảy", 7: "Chủ nhật",
};

export const NOTE_TYPE_LABELS: Record<NoteType, string> = {
  knowledge: "Ghi chú kiến thức",
  summary: "Tóm tắt",
  insight: "Góc nhìn",
  idea: "Ý tưởng",
  lesson: "Bài học",
  reflection: "Suy ngẫm cá nhân",
};

export const SOURCE_TYPE_LABELS: Record<SourceType, string> = {
  book: "Sách",
  article: "Bài viết",
  course: "Khóa học",
  video: "Video",
  podcast: "Podcast",
  experience: "Trải nghiệm cá nhân",
  other: "Nguồn khác",
};

export const IMPORTANCE_LABELS: Record<number, string> = { 1: "Thấp", 2: "Vừa", 3: "Cao" };

export function toOptions<K extends string>(labels: Record<K, string>): { value: K; label: string }[] {
  return (Object.keys(labels) as K[]).map((value) => ({ value, label: labels[value] }));
}
