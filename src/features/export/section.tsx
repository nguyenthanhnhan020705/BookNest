import { Download } from "lucide-react";
import { DATASET_LABELS, DATASETS } from "./datasets";

const link = "inline-flex min-h-10 items-center justify-center rounded-lg border border-line-strong bg-surface px-3 text-sm font-medium hover:bg-sunken";

/** Plain links: the browser downloads the files, no script needed. */
export function ExportSection() {
  return (
    <div className="space-y-5">
      <div>
        <a href="/api/export/backup" download className={`${link} gap-2`}>
          <Download aria-hidden className="size-4" />Tải bản sao lưu đầy đủ (JSON)
        </a>
        <p className="mt-2 text-sm text-muted">Gồm mọi dữ liệu bên dưới, lịch đọc và các mối liên kết. Không gồm ảnh bìa và file PDF của sách.</p>
      </div>
      <ul className="divide-y divide-line">
        {DATASETS.map((dataset) => (
          <li key={dataset} className="flex items-center justify-between gap-3 py-2">
            <span className="min-w-0 text-sm">{DATASET_LABELS[dataset]}</span>
            <span className="flex shrink-0 gap-2">
              {(["csv", "json"] as const).map((format) => (
                <a
                  key={format} href={`/api/export/${dataset}?format=${format}`} download className={link}
                  aria-label={`Tải ${DATASET_LABELS[dataset]} dạng ${format.toUpperCase()}`}
                >
                  {format.toUpperCase()}
                </a>
              ))}
            </span>
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted">
        Trong file CSV, nội dung bắt đầu bằng ký tự như = hoặc - được thêm dấu nháy đơn để bảng tính không hiểu nhầm là công thức. File JSON giữ nguyên văn.
      </p>
    </div>
  );
}
