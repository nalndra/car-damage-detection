import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";
import HeroShowcase from "./hero-showcase";

export default function Home() {
  return (
    <main className="min-h-screen overflow-hidden">
      <section className="relative isolate flex min-h-svh flex-col overflow-hidden bg-[#101318] text-white">
        <HeroShowcase />

        <nav className="relative z-10 mx-auto flex h-20 w-full max-w-[1400px] shrink-0 items-center justify-between px-6 lg:px-10">
          <Link href="/" className="flex items-center gap-2.5 text-sm font-semibold text-white">
            CarScope
          </Link>
          <Link
            href="/inspect"
            className="rounded-full border border-white/30 bg-white/10 px-4 py-2.5 text-xs font-medium text-white transition hover:border-white/60 hover:bg-white/15"
          >
            Start inspection
          </Link>
        </nav>

        <div className="relative z-10 mx-auto flex w-full max-w-[1400px] flex-1 flex-col justify-center px-6 pb-24 pt-8 lg:px-10">
          <div className="max-w-[780px]">
            <h1 className="max-w-[760px] text-[clamp(3.2rem,7.2vw,6.7rem)] font-medium leading-[0.92] tracking-[-0.065em] text-white">
              See what&apos;s hiding beneath the surface.
            </h1>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/inspect"
                className="group relative isolate flex h-14 items-center overflow-hidden rounded-full border border-white/75 px-8 text-base font-semibold text-white transition-transform duration-300 hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
              >
                <span aria-hidden="true" className="absolute inset-0 z-0 origin-left scale-x-0 bg-white transition-transform duration-300 ease-out group-hover:scale-x-100 group-focus-visible:scale-x-100" />
                <span className="relative z-10 flex items-center gap-2 transition-colors duration-300 group-hover:text-[#15171a] group-focus-visible:text-[#15171a]">
                  Start Now <ArrowRight size={18} />
                </span>
              </Link>
            </div>
          </div>

          <div className="absolute bottom-7 left-6 right-6 flex items-center justify-between border-t border-white/20 pt-4 text-[10px] font-medium uppercase tracking-[0.15em] text-white/60 lg:left-10 lg:right-10">
            <span>YOLO11m · Exterior damage detection</span>
            <a href="#how" className="flex items-center gap-2 transition hover:text-white">
              Scroll to explore <ArrowDown className="animate-[arrow-bob_1.8s_ease-in-out_infinite] motion-reduce:animate-none" size={13} />
            </a>
          </div>
        </div>
      </section>

      <section id="how" className="border-b border-zinc-200 bg-white">
        <div className="mx-auto grid max-w-[1400px] divide-y divide-zinc-200 px-6 lg:grid-cols-3 lg:divide-x lg:divide-y-0 lg:px-10">
          {[
            ["01", "Upload vehicle photos", "Choose clear exterior views or add several inspection angles."],
            ["02", "Detect and analyze", "The YOLO11 model identifies visible damage in each uploaded image."],
            ["03", "Review repair impact", "Inspect every detection and review an indicative repair range."],
          ].map(([num, title, text]) => (
            <div key={num} className="py-10 lg:px-8 lg:first:pl-0 lg:last:pr-0">
              <div className="mb-8 flex items-center justify-between text-xs text-zinc-400">
                <span>{num}</span><CheckCircle2 size={16} />
              </div>
              <h2 className="text-xl font-medium text-zinc-950">{title}</h2>
              <p className="mt-3 max-w-sm text-sm leading-6 text-zinc-600">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="damage" className="mx-auto max-w-[1400px] px-6 py-24 lg:px-10">
        <div className="grid gap-12 lg:grid-cols-[0.6fr_1.4fr]">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-blue-700">Supported classes</p>
            <h2 className="mt-5 text-4xl font-medium tracking-tight text-zinc-950">Six exterior damage categories.</h2>
          </div>
          <div className="grid grid-cols-2 border-l border-t border-zinc-200 sm:grid-cols-3">
            {["Dent", "Scratch", "Crack", "Glass Shatter", "Lamp Broken", "Tire Flat"].map((name, index) => (
              <div key={name} className="min-h-32 border-b border-r border-zinc-200 p-5">
                <span className="text-xs text-zinc-400">0{index + 1}</span>
                <p className="mt-10 text-sm font-medium text-zinc-900">{name}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
