export type Point = { x: number; y: number };

const ITERATIONS = 250;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

/**
 * Force-directed layout (Fruchterman-Reingold with a pull to the centre), scaled to
 * fill the box inside `padding`. No randomness: the same graph always looks the same.
 */
export function layoutGraph(
  ids: string[], edges: [string, string][], box: { width: number; height: number; padding: number },
): Map<string, Point> {
  // A spiral gives every node a distinct starting position.
  const points = ids.map((_, i) => ({
    x: Math.sqrt(i + 0.5) * Math.cos(i * GOLDEN_ANGLE), y: Math.sqrt(i + 0.5) * Math.sin(i * GOLDEN_ANGLE),
  }));
  const index = new Map(ids.map((id, i) => [id, i]));
  const pairs = edges.flatMap(([a, b]) => {
    const [i, j] = [index.get(a), index.get(b)];
    return i === undefined || j === undefined || i === j ? [] : [[i, j] as const];
  });

  for (let step = 0; step < ITERATIONS; step++) {
    const forces = points.map((p) => ({ x: -p.x * 0.08, y: -p.y * 0.08 }));
    const push = (i: number, j: number, strength: (distance: number) => number) => {
      const dx = points[i]!.x - points[j]!.x;
      const dy = points[i]!.y - points[j]!.y;
      const distance = Math.max(0.01, Math.hypot(dx, dy));
      const scale = strength(distance) / distance;
      forces[i]!.x += dx * scale; forces[i]!.y += dy * scale;
      forces[j]!.x -= dx * scale; forces[j]!.y -= dy * scale;
    };
    for (let i = 0; i < points.length; i++) for (let j = i + 1; j < points.length; j++) push(i, j, (d) => 1 / d);
    for (const [i, j] of pairs) push(i, j, (d) => -d * d * 0.5);

    const maxMove = 0.5 * (1 - step / ITERATIONS) + 0.01;
    points.forEach((point, i) => {
      const force = forces[i]!;
      const length = Math.hypot(force.x, force.y) || 1;
      const move = Math.min(length, maxMove) / length;
      point.x += force.x * move;
      point.y += force.y * move;
    });
  }

  const fit = (values: number[], size: number) => {
    const min = Math.min(...values);
    const span = Math.max(...values) - min;
    return (value: number) =>
      span < 1e-6 ? size / 2 : box.padding + ((value - min) / span) * (size - 2 * box.padding);
  };
  const fitX = fit(points.map((p) => p.x), box.width);
  const fitY = fit(points.map((p) => p.y), box.height);
  return new Map(ids.map((id, i) => [id, { x: fitX(points[i]!.x), y: fitY(points[i]!.y) }]));
}
