"use client";

import React, { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, ExternalLink, Quote } from "lucide-react";
import type { HomeBannerItem } from "@/app/api/home-banners/route";

export function HomeEditorialBanner() {
  const [banners, setBanners] = useState<HomeBannerItem[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/home-banners")
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled && Array.isArray(data?.banners) && data.banners.length > 0) {
          setBanners(data.banners);
          setActiveIdx(0);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (paused || banners.length <= 1) return;
    const timer = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % banners.length);
    }, 9000);
    return () => clearInterval(timer);
  }, [paused, banners.length]);

  if (banners.length === 0) return null;

  const current = banners[activeIdx % banners.length];
  const hasUrl = Boolean(current.url_link && current.url_link.trim());

  const handlePrev = () => {
    setActiveIdx((prev) => (prev - 1 + banners.length) % banners.length);
  };

  const handleNext = () => {
    setActiveIdx((prev) => (prev + 1) % banners.length);
  };

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="relative overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d111d] px-5 py-4 shadow-2xs transition-colors"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {/* Conteúdo Editorial */}
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Quote className="h-3.5 w-3.5 text-[#ea580c] shrink-0" />
              <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {current.tag || "Liderança & Pessoas"}
              </span>
              <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.2 text-[9.5px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                {current.tipo === "artigo" ? "Artigo" : "Citação"}
              </span>
            </div>

            {banners.length > 1 && (
              <div className="flex sm:hidden items-center gap-1">
                <button
                  type="button"
                  onClick={handlePrev}
                  aria-label="Anterior"
                  className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  aria-label="Próximo"
                  className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          <p className="text-sm font-semibold leading-snug text-slate-900 dark:text-white">
            &ldquo;{current.texto}&rdquo;
          </p>

          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            — {current.autor || "KantechRH"}
          </div>
        </div>

        {/* Controles e CTA à direita */}
        <div className="flex items-center justify-between sm:flex-col sm:items-end gap-2.5 shrink-0">
          {banners.length > 1 && (
            <div className="hidden sm:flex items-center gap-1.5">
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Slide anterior"
                className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <div className="flex items-center gap-1 px-1">
                {banners.map((b, i) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setActiveIdx(i)}
                    aria-label={`Ir para slide ${i + 1}`}
                    className={`h-1.5 rounded-full transition-all ${
                      i === activeIdx % banners.length
                        ? "w-4 bg-[#0B0F19] dark:bg-white"
                        : "w-1.5 bg-slate-300 dark:bg-slate-700 hover:bg-slate-400"
                    }`}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Próximo slide"
                className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {hasUrl && (
            <a
              href={current.url_link}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <span>{current.label_botao || "Ler artigo"}</span>
              <ExternalLink className="h-3 w-3 text-slate-400" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
