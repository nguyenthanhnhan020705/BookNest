"use client";

import { useRouter } from "next/navigation";
import { startTransition } from "react";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const router = useRouter();
  return (
    <div role="alert" className="py-16 text-center">
      <h1 className="text-2xl font-semibold">Chưa tải được trang này</h1>
      <p className="mb-5 mt-2 text-muted">Dữ liệu của bạn vẫn an toàn. Hãy thử tải lại.</p>
      <Button onClick={() => startTransition(() => { router.refresh(); reset(); })}>Thử lại</Button>
    </div>
  );
}
