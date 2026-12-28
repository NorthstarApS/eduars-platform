import { useMemo } from "react";
import { qrSvg } from "../../lib/classroom/qr";

export function QrCode({ text, label }: { text: string; label: string }) {
  const svg = useMemo(() => {
    try {
      return qrSvg(text, 6, 2);
    } catch {
      return "";
    }
  }, [text]);
  if (!svg) return <p role="status">{text}</p>;
  return (
    <figure className="edu-qr">
      <div className="edu-qr-frame" aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg }} />
      <figcaption className="sr-only">{label}</figcaption>
    </figure>
  );
}
