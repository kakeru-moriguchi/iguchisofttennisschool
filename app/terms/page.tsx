import type { Metadata } from "next";
import Link from "next/link";
import PageHeader from "@/components/sections/PageHeader";
import BackToHomeButton from "@/components/ui/BackToHomeButton";
import Reveal from "@/components/ui/Reveal";
import { cn } from "@/lib/utils";
import {
  makeupRules,
  makeupSectionIndex,
  termsIntro,
  termsRevisedAt,
  termsSections,
} from "@/data/terms";
import { siteConfig } from "@/data/site";

export const metadata: Metadata = {
  title: "入会規約",
  description:
    "イグチソフトテニススクールの入会規約。入会・お支払い、返金、欠席・振替、雨天時、休会・退会、安全、写真の掲載についてのルールです。",
  alternates: { canonical: "/terms" },
  openGraph: {
    title: `入会規約｜${siteConfig.name}`,
    description: "入会前に必ずお読みください。",
  },
};

function MakeupTable() {
  return (
    <>
      {/* PC：表 */}
      <div className="mt-5 hidden overflow-hidden rounded-xl border border-brand-100 md:block">
        <table className="w-full text-left text-sm">
          <thead className="bg-brand-800 text-white">
            <tr>
              <th className="px-4 py-3 font-bold">欠席の理由</th>
              <th className="px-4 py-3 font-bold">連絡の締め切り</th>
              <th className="px-4 py-3 font-bold">振替</th>
            </tr>
          </thead>
          <tbody>
            {makeupRules.map((r) => (
              <tr key={r.reason} className="border-t border-brand-100 bg-white">
                <td className="px-4 py-3 text-slate-700">{r.reason}</td>
                <td className="px-4 py-3 text-slate-600">{r.deadline}</td>
                <td
                  className={cn(
                    "px-4 py-3 font-bold",
                    r.ok ? "text-brand-700" : "text-red-600",
                  )}
                >
                  {r.makeup}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* SP：カード */}
      <ul className="mt-5 grid gap-3 md:hidden">
        {makeupRules.map((r) => (
          <li
            key={r.reason}
            className="rounded-xl border border-brand-100 bg-white p-4"
          >
            <p className="text-[15px] font-bold text-slate-800">{r.reason}</p>
            <dl className="mt-2 space-y-1 text-sm">
              <div className="flex gap-2">
                <dt className="shrink-0 text-slate-500">連絡</dt>
                <dd className="text-slate-700">{r.deadline}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="shrink-0 text-slate-500">振替</dt>
                <dd
                  className={cn(
                    "font-bold",
                    r.ok ? "text-brand-700" : "text-red-600",
                  )}
                >
                  {r.makeup}
                </dd>
              </div>
            </dl>
          </li>
        ))}
      </ul>
    </>
  );
}

export default function TermsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Terms"
        title="入会規約"
        description="入会前に必ずお読みください。お申し込みをもって、この規約に同意いただいたものとします。"
      />

      <section className="bg-white py-14 md:py-20">
        <div className="container-page max-w-3xl">
          <p className="text-sm text-slate-500">{termsRevisedAt} 改定</p>
          <p className="mt-4 text-[15px] leading-relaxed text-slate-700">
            {termsIntro}
          </p>

          {/* 目次 */}
          <nav
            aria-label="目次"
            className="mt-8 rounded-2xl border border-brand-100 bg-brand-50 p-5 sm:p-6"
          >
            <p className="text-sm font-bold text-brand-800">目次</p>
            <ol className="mt-3 grid gap-1 sm:grid-cols-2">
              {termsSections.map((s, i) => (
                <li key={s.title}>
                  <a
                    href={`#terms-${i + 1}`}
                    className="flex min-h-[40px] items-center text-sm text-slate-700 hover:text-brand-700"
                  >
                    {i + 1}. {s.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          <div className="mt-12 space-y-12">
            {termsSections.map((s, i) => (
              <Reveal key={s.title}>
                <section
                  id={`terms-${i + 1}`}
                  className="scroll-mt-24"
                >
                  <h2 className="flex flex-wrap items-center gap-2 border-b-2 border-brand-100 pb-3 text-xl font-bold text-brand-800">
                    <span>
                      {i + 1}. {s.title}
                    </span>
                    {s.important && (
                      <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-bold text-white">
                        必ずお読みください
                      </span>
                    )}
                  </h2>

                  {s.lead && (
                    <p className="mt-4 text-[15px] leading-relaxed text-slate-700">
                      {s.lead}
                    </p>
                  )}

                  {i === makeupSectionIndex && <MakeupTable />}

                  <ul className="mt-5 space-y-3">
                    {s.items.map((item) => (
                      <li
                        key={item.text}
                        className="flex gap-2.5 text-[15px] leading-relaxed text-slate-700"
                      >
                        <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                        <div>
                          {item.text}
                          {item.sub && (
                            <ul className="mt-1.5 space-y-1">
                              {item.sub.map((t) => (
                                <li key={t} className="text-sm text-slate-500">
                                  {t}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              </Reveal>
            ))}
          </div>

          <p className="mt-14 text-right text-sm text-slate-600">
            {siteConfig.name} 代表 井口雄介
          </p>

          <div className="mt-8 text-center">
            <Link
              href="/prices"
              className="inline-flex min-h-[48px] items-center rounded-xl border border-brand-200 px-6 text-sm font-bold text-brand-700 hover:bg-brand-50"
            >
              料金表を見る
            </Link>
          </div>
        </div>
      </section>

      <BackToHomeButton />
    </>
  );
}
