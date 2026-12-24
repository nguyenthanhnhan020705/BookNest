import { Button } from "./button";

export function DraftNotice({ show, onDiscard }: { show: boolean; onDiscard: () => void }) {
  if (!show) return null;
  return (
    <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-clay-soft px-3 py-2 text-sm">
      <span>Đã khôi phục bản nháp bạn chưa lưu.</span>
      <Button size="sm" variant="ghost" onClick={onDiscard}>Bỏ bản nháp</Button>
    </div>
  );
}
