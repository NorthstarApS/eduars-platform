import type { SnapGuide } from "../../lib/dnd/types";

export function SnapGuidesOverlay({
  guides,
  width,
  height,
}: {
  guides: readonly SnapGuide[];
  width: number;
  height: number;
}) {
  if (!guides.length) return null;
  return (
    <svg
      className="edu-dnd-guides"
      width={width}
      height={height}
      viewBox={"0 0 " + width + " " + height}
      aria-hidden="true"
    >
      {guides.map((guide, index) =>
        guide.axis === "x" ? (
          <line
            key={"x-" + guide.position + "-" + index}
            className={"edu-dnd-guide edu-dnd-guide-" + guide.kind}
            x1={guide.position}
            y1={guide.start}
            x2={guide.position}
            y2={guide.end}
          />
        ) : (
          <line
            key={"y-" + guide.position + "-" + index}
            className={"edu-dnd-guide edu-dnd-guide-" + guide.kind}
            x1={guide.start}
            y1={guide.position}
            x2={guide.end}
            y2={guide.position}
          />
        ),
      )}
    </svg>
  );
}
