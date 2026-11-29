import Link from "next/link";
import { Stamp, Art } from "@/components/paper";

export default function NotFound() {
  return (
    <section className="paper-grid py-24 md:py-36">
      <div className="paper-main">
        <p className="label">Error 404</p>
        <h1 className="font-display text-5xl md:text-7xl mt-3 leading-tight">Page not found <i className="text-graphite">- unlike the Riemann Hypothesis.</i></h1>
        <div className="mt-8 flex items-center gap-8"><Art src="plates/broken_seal" w={160} /><Stamp text="VOID" /></div>
        <Link href="/" className="inline-block mt-10 bg-ink text-paper px-5 py-3 hover:bg-red">Return to the paper</Link>
      </div>
    </section>
  );
}
