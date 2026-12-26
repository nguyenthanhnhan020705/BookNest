"use client";

import { Star } from "lucide-react";
import { useOptimistic, useTransition } from "react";
import { cn } from "@/components/ui/cn";
import { useToast } from "@/components/ui/toast";
import { setBookRating } from "./actions";

/** One press rates the book; pressing the current rating again removes it. */
export function RatingInput({ id, value }: { id: string; value: number | null }) {
  const [shown, setShown] = useOptimistic(value ?? 0);
  const [pending, startTransition] = useTransition();
  const toast = useToast();

  const rate = (stars: number) => !pending && startTransition(async () => {
    const next = stars === shown ? null : stars;
    setShown(next ?? 0);
    try {
      const result = await setBookRating(id, next);
      if (!result.ok) toast(result.error, "error");
    } catch {
      toast("Không kết nối được máy chủ. Vui lòng thử lại.", "error");
    }
  });

  return (
    <div role="group" aria-label="Đánh giá cá nhân" className="-mx-2 flex">
      {[1, 2, 3, 4, 5].map((stars) => (
        <button
          key={stars} type="button" aria-pressed={stars === shown} aria-label={`${stars} sao`} aria-disabled={pending || undefined} onClick={() => rate(stars)}
          title={stars === shown ? "Bấm lần nữa để bỏ đánh giá" : `${stars} sao`}
          className="grid h-11 min-w-0 flex-1 place-items-center rounded-lg text-clay transition-[background-color,scale] duration-150 ease-out hover:bg-clay-soft active:scale-90 motion-reduce:active:scale-100 lg:max-w-11"
        >
          <Star aria-hidden className={cn("size-6 transition-colors", stars <= shown ? "fill-clay" : "fill-transparent")} />
        </button>
      ))}
    </div>
  );
}
