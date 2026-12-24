import { isDataset } from "@/features/export/datasets";
import { getBackup, getDataset, getDatasetCsv } from "@/features/export/service";
import { getSessionUser, getToday } from "@/lib/session";

const problem = (message: string, status: number) =>
  Response.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });

function download(body: string, name: string, extension: "csv" | "json"): Response {
  return new Response(body, {
    headers: {
      "Content-Type": extension === "csv" ? "text/csv; charset=utf-8" : "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="booknest-${name}.${extension}"`,
      "Cache-Control": "private, no-store",
    },
  });
}

export async function GET(request: Request, { params }: { params: Promise<{ dataset: string }> }) {
  const user = await getSessionUser();
  if (!user) return problem("Vui lòng đăng nhập để xuất dữ liệu.", 401);
  const { dataset } = await params;
  const format = new URL(request.url).searchParams.get("format") ?? "json";
  try {
    const name = `${dataset}-${await getToday(user.id)}`;
    if (dataset === "backup") return download(JSON.stringify(await getBackup(user.id), null, 2), name, "json");
    if (!isDataset(dataset)) return problem("Không có loại dữ liệu này.", 404);
    if (format === "csv") return download(await getDatasetCsv(user.id, dataset), name, "csv");
    if (format === "json") return download(JSON.stringify(await getDataset(user.id, dataset), null, 2), name, "json");
    return problem("Định dạng phải là csv hoặc json.", 400);
  } catch (error) {
    console.error(error);
    return problem("Chưa xuất được dữ liệu. Vui lòng thử lại.", 500);
  }
}
