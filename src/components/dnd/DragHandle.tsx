import type { ButtonHTMLAttributes } from "react";
import { GripVertical } from "lucide-react";

export function DragHandle({
  label,
  className = "",
  size = 16,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  size?: number;
}) {
  return (
    <button
      type="button"
      className={("edu-dnd-handle " + className).trim()}
      aria-label={label}
      title={label}
      {...rest}
    >
      <GripVertical size={size} aria-hidden="true" />
    </button>
  );
}
