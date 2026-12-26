"use client";

import { Pin, Star } from "lucide-react";
import { useOptimistic, useTransition } from "react";
import type { ActionResult } from "@/lib/result";
import { Button } from "./button";
import { cn } from "./cn";
import { useToast } from "./toast";

const KINDS = {
  favorite: { icon: Star, on: "Bỏ yêu thích", off: "Đánh dấu yêu thích" },
  pin: { icon: Pin, on: "Bỏ ghim", off: "Ghim" },
};

export function ToggleButton({ kind, active, onToggle }: {
  kind: keyof typeof KINDS; active: boolean; onToggle: (next: boolean) => Promise<ActionResult<unknown>>;
}) {
  const [shown, setShown] = useOptimistic(active);
  const [pending, startTransition] = useTransition();
  const toast = useToast();
  const { icon: Icon, on, off } = KINDS[kind];
  return (
    <Button
      variant="ghost" size="icon" aria-pressed={shown} aria-label={off} title={shown ? on : off} aria-busy={pending || undefined}
      // Not disabled meanwhile: that would drop the keyboard focus.
      onClick={() => !pending && startTransition(async () => {
        setShown(!shown);
        try {
          const result = await onToggle(!shown);
          if (!result.ok) toast(result.error, "error");
        } catch {
          toast("Không kết nối được máy chủ. Vui lòng thử lại.", "error");
        }
      })}
    >
      <Icon aria-hidden className={cn("size-5", shown && "fill-clay text-clay")} />
    </Button>
  );
}
