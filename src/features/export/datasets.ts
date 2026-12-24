export const DATASET_LABELS = {
  books: "Thư viện sách",
  sessions: "Phiên đọc",
  goals: "Mục tiêu đọc",
  journals: "Nhật ký đọc",
  notes: "Ghi chú tri thức",
  highlights: "Trích dẫn",
  topics: "Chủ đề",
  tags: "Thẻ",
  links: "Liên kết ghi chú",
} as const;

export type Dataset = keyof typeof DATASET_LABELS;
export const DATASETS = Object.keys(DATASET_LABELS) as Dataset[];
export const isDataset = (value: string): value is Dataset => Object.hasOwn(DATASET_LABELS, value);
