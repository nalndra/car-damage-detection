import Image from "next/image";
import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  Camera,
  FileImage,
  Layers,
  ReceiptText,
  ScanLine,
} from "lucide-react";
import HeroShowcase from "./hero-showcase";

export default function Home() {
  return (
    <main className="min-h-screen overflow-hidden">
      <section className="relative isolate flex min-h-svh flex-col overflow-hidden bg-[#050507] text-white">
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

      <section
        id="how"
        className="relative isolate overflow-hidden bg-[radial-gradient(ellipse_100%_140px_at_50%_0%,#08070d_0%,#050507_100%)]"
      >
        <div className="mx-auto max-w-[900px] px-6 pb-12 pt-8 sm:pb-16">
          <h2 className="mb-8 text-center text-3xl font-medium tracking-tight text-white sm:text-4xl">
            How to Start
          </h2>
          <div className="relative aspect-[1200/1950] overflow-hidden">
            <Image
              src="/tutorial.svg"
              alt="Five-step guide to analyzing a car: select an image, choose the vehicle type and workshop, set the confidence threshold, and start analysis."
              fill
              sizes="(max-width: 900px) calc(100vw - 3rem), 852px"
              className="object-cover object-bottom"
            />
          </div>

          <div className="mt-14 border-t border-white/10 pt-12">
            <div className="mb-8 text-center">
              <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-white/50">
                Before you upload
              </p>
              <h3 className="mt-2.5 text-2xl font-medium tracking-tight text-white sm:text-3xl">
                Photo Tips &amp; Limitations
              </h3>
              <p className="mx-auto mt-2.5 max-w-lg text-sm leading-relaxed text-white/60">
                Keep these quick guidelines in mind for clearer detections and more reliable initial estimates.
              </p>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2">
              {[
                {
                  icon: Camera,
                  title: "Take close-up, clear photos",
                  body: "Shoot close to the damaged area rather than the whole car from afar. Keep the focus sharp with good lighting and minimal glare so scratches and dents stay visible.",
                },
                {
                  icon: Layers,
                  title: "Avoid duplicate angles of the same damage",
                  body: "Upload one photo per damaged area or side. Uploading the same damage multiple times may count it more than once in the cost estimate.",
                },
                {
                  icon: ScanLine,
                  title: "6 exterior damage types only",
                  body: "Detects dent, scratch, crack, glass shatter, lamp broken, and tire flat. Does not cover engine, interior, or internal structural damage.",
                },
                {
                  icon: ReceiptText,
                  title: "Initial cost estimate only",
                  body: "Repair costs are rough estimates based on vehicle segment and workshop preference, not a final workshop quote.",
                },
              ].map(({ icon: Icon, title, body }) => (
                <div
                  key={title}
                  className="rounded-xl border border-white/10 bg-[#121214] p-5 transition-colors hover:border-white/20"
                >
                  <div className="flex items-start gap-3.5">
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/[0.04] text-white/80">
                      <Icon size={16} />
                    </span>
                    <div>
                      <h4 className="text-sm font-medium text-white">{title}</h4>
                      <p className="mt-1.5 text-xs leading-5 text-white/60">{body}</p>
                    </div>
                  </div>
                </div>
              ))}

              <div className="rounded-xl border border-white/10 bg-white/[0.03] px-5 py-4 sm:col-span-2">
                <div className="flex flex-wrap items-center gap-3 text-xs text-white/70">
                  <span className="grid size-7 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/[0.04] text-white/80">
                    <FileImage size={15} />
                  </span>
                  <span className="font-medium text-white">Supported files:</span>
                  <span className="text-white/60">JPG, PNG, or WebP up to 15 MB.</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="damage" className="relative overflow-hidden bg-white">
        <div className="relative mx-auto max-w-[1400px] px-6 pb-24 pt-16 lg:px-10">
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
        </div>
      </section>
    </main>
  );
}
