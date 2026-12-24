import { Button } from "./button";

export function DraftNotice({ show, outdated, onDiscard }: { show: boolean; outdated?: boolean; onDiscard: () => void }) {
  if (!show) return null;
  return (
    <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-clay-soft px-3 py-2 text-sm">
      <span>
        Đã khôi phục bản nháp bạn chưa lưu.
        {outdated && " Nội dung này đã được sửa ở nơi khác sau khi bạn viết nháp, nên lưu bản nháp sẽ ghi đè bản mới hơn."}
      </span>
      <Button size="sm" variant="ghost" onClick={onDiscard}>Bỏ bản nháp</Button>
    </div>
  );
}
