"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

// The user guide, laid out as a document: title, a numbered contents list
// (sticky beside the text on wide screens), numbered sections with
// subheadings, paragraphs, lists and tip notes. All text is in the "guide"
// messages namespace.

type Section = { id: string; title: string; content: ReactNode };

function H3({ children }: { children: ReactNode }) {
  return <h3 className="mt-6 mb-2 text-base font-semibold text-gray-900 dark:text-white">{children}</h3>;
}

function P({ children }: { children: ReactNode }) {
  return <p className="my-3">{children}</p>;
}

function UL({ children }: { children: ReactNode }) {
  return <ul className="my-3 list-disc space-y-1.5 ps-5 marker:text-gray-400 dark:marker:text-gray-500">{children}</ul>;
}

function Tip({ label, children }: { label: string; children: ReactNode }) {
  return (
    <aside className="my-4 border-s-4 border-blue-500 bg-blue-50/60 py-2 ps-4 pe-3 dark:border-blue-400 dark:bg-blue-950/30">
      <span className="font-semibold text-blue-800 dark:text-blue-300">{label}: </span>
      {children}
    </aside>
  );
}

const b = (chunks: ReactNode) => <strong className="font-semibold text-gray-900 dark:text-white">{chunks}</strong>;

export function GuideTab() {
  const t = useTranslations("guide");
  const tAssets = useTranslations("assets");
  const tSettings = useTranslations("settings");
  const tip = t("tipLabel");

  const sections: Section[] = [
    {
      id: "getting-started",
      title: t("gettingStarted.title"),
      content: (
        <>
          <P>{t("gettingStarted.p1")}</P>
          <H3>{t("gettingStarted.firstStepsHeading")}</H3>
          <UL>
            <li>{t.rich("gettingStarted.step1", { b })}</li>
            <li>{t.rich("gettingStarted.step2", { b })}</li>
            <li>{t.rich("gettingStarted.step3", { b })}</li>
          </UL>
          <Tip label={tip}>{t("gettingStarted.tip")}</Tip>
        </>
      ),
    },
    {
      id: "adding-items",
      title: t("addingAssets.title"),
      content: (
        <>
          <P>{t("addingAssets.p1")}</P>
          <H3>{t("addingAssets.directEntryHeading")}</H3>
          <UL>
            <li>{t.rich("addingAssets.de1", { b })}</li>
            <li>{t("addingAssets.de2")}</li>
            <li>{t("addingAssets.de3")}</li>
            <li>{t.rich("addingAssets.de4", { b })}</li>
          </UL>
          <Tip label={tip}>{t("addingAssets.tip1")}</Tip>
          <H3>{t("addingAssets.aiHeading")}</H3>
          <UL>
            <li>{t.rich("addingAssets.ai1", { b })}</li>
            <li>{t("addingAssets.ai2")}</li>
            <li>{t("addingAssets.ai3")}</li>
          </UL>
          <Tip label={tip}>{t("addingAssets.tip2")}</Tip>
        </>
      ),
    },
    {
      id: "worklist",
      title: t("worklist.title"),
      content: (
        <>
          <P>{t("worklist.p1")}</P>
          <H3>{t("worklist.captureHeading")}</H3>
          <UL>
            <li>{t.rich("worklist.c1", { b })}</li>
            <li>{t("worklist.c2")}</li>
            <li>{t.rich("worklist.c3", { b })}</li>
          </UL>
          <H3>{t("worklist.processHeading")}</H3>
          <UL>
            <li>{t("worklist.p2")}</li>
            <li>{t("worklist.p3")}</li>
            <li>{t("worklist.p4")}</li>
          </UL>
          <H3>{t("worklist.missingHeading")}</H3>
          <UL>
            <li>{t.rich("worklist.m1", { b })}</li>
            <li>{t.rich("worklist.m2", { b })}</li>
          </UL>
          <Tip label={tip}>{t("worklist.tip")}</Tip>
        </>
      ),
    },
    {
      id: "organising",
      title: t("organising.title"),
      content: (
        <>
          <H3>{t("organising.searchHeading")}</H3>
          <UL>
            <li>{t.rich("organising.s1", { b })}</li>
            <li>{t.rich("organising.s2", { b })}</li>
            <li>{t.rich("organising.s3", { b })}</li>
            <li>{t("organising.s4")}</li>
          </UL>
          <H3>{t("organising.sortHeading")}</H3>
          <P>{t("organising.sortP")}</P>
          <H3>{t("organising.tagsHeading")}</H3>
          <UL>
            <li>{t("organising.t1")}</li>
            <li>{t("organising.t2")}</li>
            <li>{t.rich("organising.t3", { b })}</li>
          </UL>
          <H3>{t("organising.multiHeading")}</H3>
          <UL>
            <li>{t("organising.ms1")}</li>
            <li>{t("organising.ms2")}</li>
            <li>{t("organising.ms3")}</li>
          </UL>
        </>
      ),
    },
    {
      id: "item-detail",
      title: t("assetDetail.title"),
      content: (
        <>
          <P>{t("assetDetail.p1")}</P>
          <H3>{t("assetDetail.seeHeading")}</H3>
          <UL>
            <li>{t("assetDetail.see1")}</li>
            <li>{t("assetDetail.see2")}</li>
            <li>{t("assetDetail.see3")}</li>
            <li>{t("assetDetail.see4")}</li>
          </UL>
          <H3>{t("assetDetail.editHeading")}</H3>
          <UL>
            <li>{t.rich("assetDetail.e1", { b })}</li>
            <li>{t("assetDetail.e2")}</li>
          </UL>
          <H3>{t("assetDetail.navHeading")}</H3>
          <UL>
            <li>{t.rich("assetDetail.n1", { b })}</li>
            <li>{t("assetDetail.n2")}</li>
          </UL>
        </>
      ),
    },
    {
      id: "documents",
      title: tAssets("receipts.heading"),
      content: (
        <>
          <P>{t("documents.p1")}</P>
          <H3>{t("documents.attachHeading")}</H3>
          <UL>
            <li>{t.rich("documents.a1", { b })}</li>
            <li>{t.rich("documents.a2", { b })}</li>
            <li>{t("documents.a3")}</li>
          </UL>
          <H3>{t("documents.viewHeading")}</H3>
          <P>{t("documents.viewP")}</P>
          <Tip label={tip}>{t("documents.tip")}</Tip>
        </>
      ),
    },
    {
      id: "locations",
      title: tSettings("properties.title"),
      content: (
        <>
          <P>{t("properties.p1")}</P>
          <H3>{t("properties.createHeading")}</H3>
          <UL>
            <li>{t.rich("properties.c1", { b })}</li>
            <li>{t("properties.c2")}</li>
            <li>{t.rich("properties.c3", { b })}</li>
          </UL>
          <Tip label={tip}>{t("properties.tip")}</Tip>
        </>
      ),
    },
    {
      id: "export",
      title: t("export.title"),
      content: (
        <>
          <P>{t.rich("export.p1", { b })}</P>
          <UL>
            <li>{t.rich("export.e1", { b })}</li>
            <li>{t.rich("export.e2", { b })}</li>
            <li>{t("export.e3")}</li>
          </UL>
          <Tip label={tip}>{t("export.tip")}</Tip>
        </>
      ),
    },
    {
      id: "settings",
      title: t("settingsOverview.title"),
      content: (
        <UL>
          <li>{t.rich("settingsOverview.account", { b })}</li>
          <li>{t.rich("settingsOverview.properties", { b })}</li>
          <li>{t.rich("settingsOverview.locations", { b })}</li>
          <li>{t.rich("settingsOverview.categories", { b })}</li>
          <li>{t.rich("settingsOverview.tags", { b })}</li>
          <li>{t.rich("settingsOverview.data", { b })}</li>
          <li>{t.rich("settingsOverview.activity", { b })}</li>
          <li>{t.rich("settingsOverview.preferences", { b })}</li>
        </UL>
      ),
    },
    {
      id: "tips",
      title: t("tips.title"),
      content: (
        <UL>
          <li>{t("tips.t1")}</li>
          <li>{t("tips.t2")}</li>
          <li>{t("tips.t3")}</li>
          <li>{t("tips.t4")}</li>
          <li>{t("tips.t5")}</li>
          <li>{t.rich("tips.t6", { b })}</li>
          <li>{t.rich("tips.t7", { b })}</li>
          <li>{t.rich("tips.t8", { b })}</li>
        </UL>
      ),
    },
  ];

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_14rem] lg:gap-12">
      {/* Contents — a box above the text on small screens, a sticky column beside it on wide ones */}
      <aside className="mb-8 lg:order-last lg:mb-0">
        <nav
          aria-labelledby="guide-contents"
          className="rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-900 lg:sticky lg:top-24 lg:border-0 lg:bg-transparent lg:p-0 lg:dark:bg-transparent"
        >
          <h2 id="guide-contents" className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500">
            {t("contents")}
          </h2>
          <ol className="space-y-1 text-sm">
            {sections.map((s, i) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  className="flex gap-2 rounded-md px-1 py-0.5 text-gray-600 hover:text-blue-600 dark:text-gray-300 dark:hover:text-blue-400"
                >
                  <span className="w-5 shrink-0 text-end tabular-nums text-gray-400 dark:text-gray-500">{i + 1}.</span>
                  <span>{s.title}</span>
                </a>
              </li>
            ))}
          </ol>
        </nav>
      </aside>

      <article className="min-w-0 text-[15px] leading-7 text-gray-700 dark:text-gray-300">
        <header className="mb-8">
          <h1 className="font-display text-3xl font-bold text-gray-900 dark:text-white">{t("documentTitle")}</h1>
          <p className="mt-3 text-base text-gray-500 dark:text-gray-400">{t("intro")}</p>
        </header>

        {sections.map((s, i) => (
          <section key={s.id} id={s.id} aria-labelledby={`${s.id}-title`} className="scroll-mt-24 [&+&]:mt-12">
            <h2
              id={`${s.id}-title`}
              className="mb-3 flex items-baseline gap-3 border-b border-gray-200 pb-2 text-xl font-semibold text-gray-900 dark:border-gray-700 dark:text-white"
            >
              <span className="tabular-nums text-gray-400 dark:text-gray-500">{i + 1}.</span>
              {s.title}
            </h2>
            {s.content}
          </section>
        ))}
      </article>
    </div>
  );
}
