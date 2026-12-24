// Works out where each service goes on the big map, and the lines between them.
// A service sits one column to the right of the services that use it.
export const NODE = { width: 186, height: 68 };
const ROW_GAP = 56;
const COLUMN_GAP = { min: 48, max: 130 };
const PADDING = { x: 32, y: 48 };

// `availableWidth` is the room on the page. The map gets wider than that if it has to, and then scrolls.
export function layoutServiceMap(services, availableWidth) {
  const columns = placeInColumns(services);
  const roomForGaps = availableWidth - columns.length * NODE.width - PADDING.x * 2;
  const evenGap = roomForGaps / Math.max(columns.length - 1, 1);
  const columnGap = Math.min(Math.max(evenGap, COLUMN_GAP.min), COLUMN_GAP.max);
  const longest = Math.max(...columns.map((column) => column.length));
  const height = heightOf(longest) + PADDING.y * 2;
  const width = columns.length * NODE.width + (columns.length - 1) * columnGap + PADDING.x * 2;

  // Each column is centred from top to bottom.
  const positions = new Map();
  columns.forEach((column, columnIndex) => {
    const top = (height - heightOf(column.length)) / 2;
    column.forEach((service, rowIndex) => {
      positions.set(service.id, {
        x: PADDING.x + columnIndex * (NODE.width + columnGap),
        y: top + rowIndex * (NODE.height + ROW_GAP),
      });
    });
  });

  const lines = services.flatMap((service) =>
    service.dependsOn.map((target) => ({
      from: service.id,
      to: target.id,
      ...drawLine(positions.get(service.id), positions.get(target.id)),
    })),
  );
  return { width, height, positions, lines };
}

const heightOf = (rows) => rows * NODE.height + (rows - 1) * ROW_GAP;

function placeInColumns(services) {
  const depths = new Map();

  function depthOf(service, path) {
    if (path.includes(service)) return 0; // the dependencies form a loop, so stop following it
    if (!depths.has(service)) {
      const users = services.filter((other) => other.dependsOn.some((item) => item.id === service.id));
      depths.set(service, Math.max(0, ...users.map((other) => depthOf(other, [...path, service]) + 1)));
    }
    return depths.get(service);
  }
  services.forEach((service) => depthOf(service, []));

  // Loops can leave a depth unused, so number the columns by the depths that exist.
  const usedDepths = [...new Set(depths.values())].sort((a, b) => a - b);
  const columns = usedDepths.map((depth) => services.filter((service) => depths.get(service) === depth));

  // Put each service near the ones that use it, so fewer lines cross.
  for (let index = 1; index < columns.length; index += 1) {
    const before = columns.slice(0, index).flat();
    const averageRow = (service) => {
      const rows = before
        .filter((other) => other.dependsOn.some((item) => item.id === service.id))
        .map((other) => columns.find((column) => column.includes(other)).indexOf(other));
      return rows.reduce((sum, row) => sum + row, 0) / Math.max(rows.length, 1);
    };
    columns[index].sort((a, b) => averageRow(a) - averageRow(b));
  }
  return columns;
}

// Returns two SVG paths: the line and its arrow head.
function drawLine(from, to) {
  if (to.x > from.x) {
    const start = { x: from.x + NODE.width, y: from.y + NODE.height / 2 };
    const end = { x: to.x - 2, y: to.y + NODE.height / 2 };
    const bend = (end.x - start.x) / 2;
    return {
      line: `M ${start.x} ${start.y} C ${start.x + bend} ${start.y} ${end.x - bend} ${end.y} ${end.x} ${end.y}`,
      arrow: `M ${end.x - 6} ${end.y - 4} L ${end.x} ${end.y} L ${end.x - 6} ${end.y + 4}`,
    };
  }
  // Part of a loop: go back underneath the boxes.
  const start = { x: from.x + NODE.width / 2 + 16, y: from.y + NODE.height };
  const end = { x: to.x + NODE.width / 2 - 16, y: to.y + NODE.height + 2 };
  const low = Math.max(start.y, end.y) + 44;
  return {
    line: `M ${start.x} ${start.y} C ${start.x} ${low} ${end.x} ${low} ${end.x} ${end.y}`,
    arrow: `M ${end.x - 4} ${end.y + 6} L ${end.x} ${end.y} L ${end.x + 4} ${end.y + 6}`,
  };
}
