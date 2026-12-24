import Link from "next/link";
import { Link2 } from "lucide-react";

export function Brand() {
  return (
    <Link href="/" aria-label="LinkPulse home" className="brand">
      <span>
        <Link2 size={20} strokeWidth={2.2} />
      </span>
      LinkPulse
    </Link>
  );
}
