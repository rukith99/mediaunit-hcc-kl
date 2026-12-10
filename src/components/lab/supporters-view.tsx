"use client";

import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { LAB_CONFIG } from "@/lib/lab/config";
import {
  ANON,
  findUnit,
  GOAL,
  isDone,
  money,
  unitLabel,
} from "@/lib/lab/donations";
import { useDonations } from "@/lib/lab/use-donations";
import { BrandLockup, Eyebrow } from "./brand";

export function SupportersView() {
  const { donations, state, loaded, remote } = useDonations();

  // sponsors who hold an item (first sponsor of each unit), in the order they gave
  const sponsors = donations.filter(
    (d) =>
      d.type === "sponsor" && state.units.get(d.unitId ?? "")?.sponsor === d,
  );
  // everyone else: names only, newest first, no duplicates; anonymous gifts are counted, not named
  const seen = new Set<string>();
  const names: string[] = [];
  let anonymous = 0;
  for (const d of [...donations].reverse()) {
    if (d.type === "sponsor") continue;
    const n = (d.name || "").trim();
    if (!n || n === ANON) {
      anonymous++;
      continue;
    }
    if (!seen.has(n.toLowerCase())) {
      seen.add(n.toLowerCase());
      names.push(n);
    }
  }
  const pct = Math.min(100, (state.total / GOAL) * 100);
  const funded = [...state.units.values()].filter(isDone).length;

  return (
    <main className="mx-auto max-w-225 px-5 pb-24 pt-5 md:px-10">
      <nav className="mb-14 flex items-center justify-between gap-4 md:mb-24">
        <BrandLockup />
        <Button
          asChild
          variant="outline"
          className="h-10 rounded-full px-4 font-semibold transition-colors duration-300 hover:border-primary hover:text-primary"
        >
          <Link href="/?skipintro">
            <ArrowLeftIcon /> Back to the contribute
          </Link>
        </Button>
      </nav>

      <header className="flex animate-rise flex-col items-center text-center">
        <Eyebrow>{`Crusaders' Media Fundraiser`}</Eyebrow>
        <h1 className="display-title mt-4 max-w-190 text-[clamp(38px,6vw,72px)] text-primary">
          Thanks for your generous support
        </h1>
        <p className="mt-5 max-w-130 text-base leading-relaxed">
          Every name on this page helped put real equipment into the hands of
          the students of {LAB_CONFIG.schoolName}. We are deeply grateful.
        </p>
      </header>

      <section
        className="mt-12 grid grid-cols-3 gap-2 animate-rise [animation-delay:.15s] md:gap-4"
        aria-label="Totals"
      >
        {[
          { v: money(state.total), l: `${Math.floor(pct)}% of ${money(GOAL)}` },
          { v: String(donations.length), l: "gifts received" },
          { v: `${funded} / ${state.units.size}`, l: "items funded" },
        ].map((s) => (
          <Card
            key={s.l}
            className="gap-0 rounded-2xl border-0 py-0 shadow-soft"
          >
            <CardContent className="p-4 md:p-5">
              <b className="block text-lg font-bold tracking-[-0.04em] md:text-[26px]">
                {s.v}
              </b>
              <span className="text-xs text-muted-foreground md:text-[13px]">
                {s.l}
              </span>
            </CardContent>
          </Card>
        ))}
      </section>
      <Progress value={pct} className="mt-5 h-1 bg-border *:bg-gold" />

      <h2 className="mb-4 mt-16 flex items-center gap-2 text-xl font-bold tracking-[-0.03em]">
        <span className="size-2 rounded-full bg-gold" /> Item sponsors
      </h2>
      <Card className="gap-0 rounded-2xl border-0 py-1 shadow-soft">
        <CardContent className="px-5">
          {sponsors.length ? (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="text-xs">Name</TableHead>
                  <TableHead className="text-xs">Item</TableHead>
                  <TableHead className="text-right text-xs">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sponsors.map((d, i) => {
                  const u = findUnit(d.unitId);
                  return (
                    <TableRow key={`${d.unitId}-${i}`}>
                      <TableCell className="whitespace-normal py-4 text-[15px] font-bold">
                        {d.name}
                      </TableCell>
                      <TableCell className="whitespace-normal text-muted-foreground">
                        {u ? unitLabel(u) : d.item}
                      </TableCell>
                      <TableCell className="text-right font-semibold">
                        {money(u?.price ?? d.amount)}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          ) : (
            <p className="py-4 text-sm text-muted-foreground">
              {loaded
                ? "No items sponsored yet. Be the first to sponsor one."
                : "Loading…"}
            </p>
          )}
        </CardContent>
      </Card>

      <h2 className="mb-4 mt-16 flex items-center gap-2 text-xl font-bold tracking-[-0.03em]">
        <span className="size-2 rounded-full bg-gold" /> Our supporters
      </h2>
      {names.length ? (
        <ul className="flex flex-wrap gap-2.5">
          {names.map((n) => (
            <li
              key={n}
              className="rounded-full bg-white px-4 py-2 text-sm font-semibold shadow-soft"
            >
              {n}
            </li>
          ))}
        </ul>
      ) : (
        !anonymous && (
          <p className="text-sm text-muted-foreground">
            Your name could be the first here.
          </p>
        )
      )}
      {anonymous > 0 && (
        <p className="mt-4 text-sm text-muted-foreground">
          {names.length ? "And " : ""}
          {anonymous} supporter{anonymous > 1 ? "s" : ""} who chose to give
          anonymously.
        </p>
      )}

      <section className="mt-20 flex flex-col items-center gap-4 text-center">
        <p className="display-title text-[clamp(24px,3vw,32px)]">
          Want to see your name here?
        </p>
        <Button
          asChild
          className="h-11 rounded-full px-6 font-bold hover:bg-purple-dark"
        >
          <Link href="/?skipintro">Give to the lab</Link>
        </Button>
        <p className="mt-2 flex flex-wrap justify-center gap-x-3 text-xs text-muted-foreground">
          <span>Questions?</span>
          {LAB_CONFIG.contact.map((c) => (
            <span key={c}>{c}</span>
          ))}
        </p>
        {!remote && (
          <p className="text-xs text-muted-foreground">
            Preview mode: donations are only saved in this browser until the
            site is connected to the database.
          </p>
        )}
      </section>
    </main>
  );
}
