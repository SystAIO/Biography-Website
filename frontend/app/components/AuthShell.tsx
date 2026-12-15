import Wordmark from "./Wordmark";

type Props = {
  tone?: "ink" | "navy";
  headline: React.ReactNode;
  intro: string;
  steps?: string[];
  footnote?: string;
  children: React.ReactNode;
};

export default function AuthShell({ tone = "ink", headline, intro, steps, footnote, children }: Props) {
  const bg = tone === "navy" ? "bg-navy" : "bg-ink";
  return (
    <main className="min-h-screen bg-paper">
      <div className="mx-auto grid min-h-screen max-w-[1600px] lg:grid-cols-2">
        <section className={`${bg} flex flex-col justify-between px-8 py-10 text-white sm:px-14 lg:px-20 lg:py-14`}>
          <Wordmark light />
          <div className="max-w-[540px] py-16">
            <h1 className="font-serif text-[clamp(36px,4.4vw,60px)] leading-[1.08]">{headline}</h1>
            <p className="mt-7 max-w-[440px] text-[15px] leading-relaxed text-white/65">{intro}</p>
            {steps && (
              <ol className="mt-9 space-y-5">
                {steps.map((step, i) => (
                  <li key={step} className="flex items-start gap-4 text-[14px] text-white/80">
                    <span className="font-serif text-[18px] text-ember">0{i + 1}</span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
          <p className="max-w-[420px] text-[12px] leading-relaxed text-white/45">{footnote}</p>
        </section>

        <section className="flex items-center justify-center px-6 py-14 sm:px-12">
          <div className="w-full max-w-[460px]">{children}</div>
        </section>
      </div>
    </main>
  );
}
