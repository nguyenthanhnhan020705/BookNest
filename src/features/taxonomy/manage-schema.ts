import { z } from "zod";
import { optionalText, requiredText } from "@/lib/validation";

/** Offered as one-click additions; never created automatically. */
export const SUGGESTED_TOPICS = [
  "Phát triển bản thân", "Tâm lý học", "Công nghệ", "Kinh doanh", "Kinh tế", "Khoa học",
  "Lịch sử", "Triết học", "GIS & Địa lý", "Lập trình", "Năng suất cá nhân",
];

export const topicSchema = z.object({
  name: requiredText(80, "Vui lòng nhập tên chủ đề."),
  description: optionalText(500),
});

// Commas separate tags in the tag input, so a name cannot contain one.
const tagName = requiredText(50, "Vui lòng nhập tên thẻ.").refine((name) => !name.includes(","), "Tên thẻ không được chứa dấu phẩy.");
export const tagSchema = z.object({ name: tagName });
export const renameTagSchema = z.object({
  name: tagName,
  /** Set after the user confirms merging into the tag that already has this name. */
  merge: z.boolean().default(false),
});
