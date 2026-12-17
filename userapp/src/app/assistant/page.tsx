"use client";
import Link from "next/link";
import { ArrowRight, Send, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { cityBySlug, type AskKey, type Recommendation, type RecommendResponse } from "@rentsathi/shared";
import { api } from "@/lib/api";
import { fmt, mediaUrl, money, pkDateTime, span, titleOf } from "@/lib/format";
import { useI18n } from "@/components/i18n-provider";
import { usePlace } from "@/components/place-provider";
import { EquipmentImage } from "@/components/equipment-image";
import { ResultReveal } from "@/components/result-reveal";
import { methodKey } from "@/components/availability";
import { Alert, Button, Card } from "@/components/ui";
import type { MessageKey } from "@/i18n/messages";

type Answers = { depositIncluded?: boolean; skip: AskKey[] };
type Bubble = { from: "me" | "bot"; text: string };

/** Quick replies send fixed Roman Urdu words the server's reader understands, whatever the UI language. */
const QUICK: Record<Exclude<AskKey, "item" | "deposit">, { label: MessageKey; send: string }[]> = {
  day: [{ label: "asst.q.today", send: "aaj" }, { label: "asst.q.tomorrow", send: "kal" }, { label: "asst.q.dayAfter", send: "parson" }],
  time: [{ label: "asst.q.morning", send: "subah 10 baje" }, { label: "asst.q.afternoon", send: "dopahar 2 baje" }, { label: "asst.q.evening", send: "shaam 6 baje" }],
  duration: [{ label: "asst.q.4h", send: "4 ghante" }, { label: "asst.q.1d", send: "1 din" }, { label: "asst.q.2d", send: "2 din" }],
};

export default function AssistantPage() {
  const { t } = useI18n();
  const [messages, setMessages] = useState<string[]>([]);
  const [answers, setAnswers] = useState<Answers>({ skip: [] });
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const [text, setText] = useState("");
  const { place } = usePlace();
  const endRef = useRef<HTMLDivElement>(null);

  const ask = useMutation({
    mutationFn: (body: { messages: string[]; answers: Answers }) =>
      api<RecommendResponse>("/recommendations", { method: "POST", body: JSON.stringify({ ...body, ...place }) }),
    onSuccess: (r) => {
      if (r.ask) setBubbles((b) => [...b, { from: "bot", text: t(`asst.ask.${r.ask}` as MessageKey) }]);
      feedback.reset();
    },
  });
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [bubbles, ask.data]);

  const send = (msg: string, shown = msg, nextAnswers = answers) => {
    const next = msg ? [...messages, msg].slice(-8) : messages;
    setMessages(next);
    setAnswers(nextAnswers);
    setBubbles((b) => [...b, { from: "me", text: shown }]);
    ask.mutate({ messages: next, answers: nextAnswers });
  };
  const reset = () => {
    setMessages([]); setAnswers({ skip: [] }); setBubbles([]); setText(""); ask.reset();
  };
  const r = ask.data;
  const pending = r?.ask ?? null;

  const feedback = useMutation({
    mutationFn: (helpful: boolean) => api(`/recommendations/${r!.eventId}/feedback`, { method: "POST", body: JSON.stringify({ helpful }) }),
  });
  const clicked = (id: string) => {
    if (r?.eventId) api(`/recommendations/${r.eventId}/feedback`, { method: "POST", body: JSON.stringify({ clickedId: id }), keepalive: true }).catch(() => {});
  };

  return (
    <div className="rs-assistant rs-assistant-v2">
      <header className="rs-assistant-intro">
        <div className="rs-assistant-title">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary text-primary-fg"><Sparkles size={23} aria-hidden /></span>
          <div><h1 className="rs-title">{t("asst.title")}</h1><p>{t("asst.intro")}</p></div>
        </div>
        {messages.length > 0 && <Button variant="ghost" disabled={ask.isPending} onClick={reset}>{t("asst.startOver")}</Button>}
      </header>

      <div className="rs-conversation rs-conversation-v2 space-y-4">
      {messages.length === 0 && (
        <button onClick={() => send(t("asst.example"))} className="rs-assistant-example min-h-11 rounded-2xl border border-line bg-accent px-5 py-4 text-start text-sm hover:border-primary">
          <span className="block text-xs text-muted">{t("asst.tryExample")}</span>
          {t("asst.example")}
        </button>
      )}

      <ol className="space-y-2" aria-live="polite">
        {bubbles.map((b, i) => (
          <li key={i} className={`flex ${b.from === "me" ? "justify-end" : "justify-start"}`}>
            <p className={`max-w-[85%] rounded-2xl px-4 py-2 ${b.from === "me" ? "bg-primary text-primary-fg" : "border border-line bg-surface"}`}>{b.text}</p>
          </li>
        ))}
      </ol>

      {ask.isPending && <p role="status" className="text-sm text-muted">{t("common.loading")}</p>}
      {ask.isError && <Alert tone="error">{t("asst.error")} <Button variant="ghost" onClick={() => ask.mutate({ messages, answers })}>{t("common.retry")}</Button></Alert>}

      {pending && !ask.isPending && (
        <div className="flex flex-wrap gap-2">
          {pending === "deposit" ? (
            <>
              <Button variant="ghost" onClick={() => send("", t("asst.q.yes"), { ...answers, depositIncluded: true })}>{t("asst.q.yes")}</Button>
              <Button variant="ghost" onClick={() => send("", t("asst.q.no"), { ...answers, depositIncluded: false })}>{t("asst.q.no")}</Button>
            </>
          ) : pending !== "item" && QUICK[pending].map((q) => (
            <Button key={q.send} variant="ghost" onClick={() => send(q.send, t(q.label))}>{t(q.label)}</Button>
          ))}
          {pending !== "item" && (
            <button className="min-h-11 px-2 text-sm text-primary underline" onClick={() => send("", t("asst.skip"), { ...answers, skip: [...answers.skip, pending] })}>
              {t("asst.skip")}
            </button>
          )}
        </div>
      )}

      {r && !r.ask && !ask.isPending && <Results r={r} onClick={clicked} />}

      {r && !r.ask && !ask.isPending && r.eventId && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {feedback.isSuccess ? <p className="text-muted">{t("asst.thanks")}</p> : (
            <>
              <span>{t("asst.helpful")}</span>
              <Button variant="ghost" disabled={feedback.isPending} onClick={() => feedback.mutate(true)}>{t("asst.yes")}</Button>
              <Button variant="ghost" disabled={feedback.isPending} onClick={() => feedback.mutate(false)}>{t("asst.no")}</Button>
            </>
          )}
        </div>
      )}
      {feedback.isError && <Alert tone="error">{t("asst.error")}</Alert>}
      {r && !r.ask && <p className="text-xs text-muted">{t("asst.matcher")}</p>}

      <form
        className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] flex gap-2 rounded-lg border border-line bg-surface p-2 md:bottom-2"
        onSubmit={(e) => {
          e.preventDefault();
          const v = text.trim();
          if (!v || ask.isPending) return;
          setText("");
          send(v);
        }}
      >
        <label htmlFor="asst-input" className="sr-only">{t("asst.placeholder")}</label>
        <input id="asst-input" value={text} onChange={(e) => setText(e.target.value)} maxLength={500} placeholder={t("asst.placeholder")}
          className="min-h-11 min-w-0 flex-1 rounded-md border border-line bg-surface px-3" dir="auto" />
        <Button type="submit" disabled={!text.trim() || ask.isPending}><Send size={16} className="rtl:-scale-x-100" aria-hidden />{t("asst.send")}</Button>
      </form>
      <div ref={endRef} />
      <Link href="/search" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary hover:underline">
        {t("saved.browse")}<ArrowRight size={16} className="rtl:-scale-x-100" aria-hidden />
      </Link>
      </div>
    </div>
  );
}

function Results({ r, onClick }: { r: RecommendResponse; onClick: (id: string) => void }) {
  const { t, locale } = useI18n();
  const f = r.filters;
  const city = f.city ? cityBySlug(f.city) : undefined;
  return (
    <div className="space-y-4">
      <Card className="space-y-1 text-sm">
        <h2 className="font-semibold">{t("asst.understood")}</h2>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
          <dt className="text-muted">{t("asst.f.what")}</dt><dd>{f.terms.join(", ")}</dd>
          {city && <><dt className="text-muted">{t("asst.f.city")}</dt><dd>{locale === "ur" ? city.nameUr : city.nameEn}</dd></>}
          {f.start && <><dt className="text-muted">{t("asst.f.start")}</dt><dd>{pkDateTime(f.start, locale)}</dd></>}
          {f.durationMinutes && <><dt className="text-muted">{t("asst.f.duration")}</dt><dd>{span(f.durationMinutes, t)}</dd></>}
          {f.budget !== null && (
            <><dt className="text-muted">{t("asst.f.budget")}</dt>
              <dd><span dir="ltr">{money(f.budget)}</span> ({f.depositIncluded ? t("asst.f.depositIn") : t("asst.f.depositOut")})</dd></>
          )}
          {f.delivery && <><dt className="text-muted">{t("asst.f.delivery")}</dt><dd>✓</dd></>}
        </dl>
        {f.assumedDuration && <p className="text-xs text-muted">{t("asst.assumedDay")}</p>}
      </Card>

      {r.results.length === 0 && r.packages.length === 0 && (
        <Alert tone="pending">
          <p className="font-medium">{t("unmet.title")}</p>
          <ul className="mt-1 list-inside list-disc">{r.unmet.map((u) => <li key={u}>{t(`unmet.${u}` as MessageKey)}</li>)}</ul>
        </Alert>
      )}
      {r.results.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold">{t("asst.results")}</h2>
          {r.results.map((x, index) => <ResultReveal key={x.id} index={index} requested><Match x={x} onClick={onClick} /></ResultReveal>)}
        </section>
      )}
      {r.packages.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold">{t("asst.packages")}</h2>
          {r.packages.map((x, index) => <ResultReveal key={x.id} index={index} requested><Match x={x} onClick={onClick} /></ResultReveal>)}
        </section>
      )}
    </div>
  );
}

/** One match with reasons built only from catalog facts the server returned. */
function Match({ x, onClick }: { x: Recommendation; onClick: (id: string) => void }) {
  const { t, locale } = useI18n();
  const f = x.facts;
  const m = (v: number) => money(v);
  const reasons = [
    f.matchedTerms.length ? fmt(t("why.matches"), { terms: f.matchedTerms.join(", ") }) : null,
    x.kind === "package" && f.itemCount ? fmt(t("why.kit"), { n: f.itemCount, p: (f.discountBps ?? 0) / 100 }) : null,
    fmt(t("why.price"), { rent: m(f.rent), method: f.method ? t(methodKey(f.method)) : fmt(t("pkg.off"), { p: (f.discountBps ?? 0) / 100 }) }),
    f.budget !== null ? fmt(t(f.depositInBudget ? "why.budgetDeposit" : "why.budget"), { budget: m(f.budget) }) : null,
    fmt(t("why.deposit"), { deposit: m(f.deposit) }),
    f.freeUnits === null ? t("why.notChecked") : fmt(t("why.free"), { n: f.freeUnits }),
    f.distanceKm !== null ? fmt(t("why.away"), { km: f.distanceKm }) : `${f.area}, ${f.city}`,
    f.deliveryFee !== null ? fmt(t("why.delivery"), { fee: m(f.deliveryFee) }) : null,
  ].filter((s): s is string => !!s);
  const href = x.kind === "package" ? `/packages/${x.slug}` : `/equipment/${x.slug}`;
  const photo = mediaUrl(x.photo, x.slug);
  return (
    <Link href={href} onClick={() => onClick(x.id)} className="flex gap-3 rounded-2xl border border-line bg-surface p-3 hover:border-primary">
      <div className="relative size-20 shrink-0 overflow-hidden rounded-xl bg-canvas">
        <EquipmentImage src={photo} sizes="80px" />
      </div>
      <div className="min-w-0 flex-1 text-sm">
        <h3 className="font-semibold">{titleOf(x, locale)}</h3>
        <ul className="mt-1 space-y-0.5 text-muted">{reasons.map((s) => <li key={s}>• {s}</li>)}</ul>
      </div>
    </Link>
  );
}
