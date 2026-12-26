import Link from "next/link";
import { NOTE_TYPE_LABELS } from "@/lib/labels";
import { cutText } from "@/lib/names";
import { layoutGraph } from "./graph-layout";
import type { NoteGraph } from "./service";

const BOX = { width: 960, height: 640, padding: 70 };
/** Few notes in the large box would sit far apart and need scrolling on a phone. */
const SMALL_BOX = { width: 420, height: 320, padding: 80 };
const shorten = (title: string) => (title.length > 24 ? `${cutText(title, 23).trimEnd()}…` : title);

/** Scrolls inside its own box on small screens, so labels stay readable. */
export function Graph({ graph }: { graph: NoteGraph }) {
  const small = graph.nodes.length <= 8;
  const box = small ? SMALL_BOX : BOX;
  const points = layoutGraph(graph.nodes.map((node) => node.id), graph.edges, box);
  return (
    <div role="region" aria-label="Đồ thị kết nối, có thể cuộn ngang" tabIndex={0} className="overflow-x-auto rounded-xl border border-line bg-surface">
      <svg viewBox={`0 0 ${box.width} ${box.height}`} className={small ? "mx-auto block w-full max-w-2xl" : "block w-full min-w-[48rem]"}>
        <g aria-hidden className="stroke-line-strong" strokeWidth={1.5}>
          {graph.edges.map(([a, b]) => {
            const [from, to] = [points.get(a)!, points.get(b)!];
            return <line key={`${a}-${b}`} x1={from.x} y1={from.y} x2={to.x} y2={to.y} />;
          })}
        </g>
        {graph.nodes.map((node) => {
          const { x, y } = points.get(node.id)!;
          const radius = 8 + Math.min(10, node.degree * 1.5);
          return (
            <Link
              key={node.id} href={`/vault/${node.id}`} prefetch={false} className="group outline-none"
              aria-label={`${node.title}, ${NOTE_TYPE_LABELS[node.type]}, ${node.degree} liên kết`}
            >
              <title>{node.title}</title>
              <circle
                cx={x} cy={y} r={radius} strokeWidth={3}
                className="fill-accent stroke-surface group-hover:fill-clay group-focus-visible:fill-clay group-focus-visible:stroke-ink"
              />
              <text
                x={x} y={y + radius + 16} textAnchor="middle" fontSize={13} strokeWidth={4} paintOrder="stroke"
                className="fill-ink stroke-surface group-hover:underline group-focus-visible:underline"
              >
                {shorten(node.title)}
              </text>
            </Link>
          );
        })}
      </svg>
    </div>
  );
}
