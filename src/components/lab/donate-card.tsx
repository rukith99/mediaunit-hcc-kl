"use client";

import { forwardRef } from "react";
import { ArrowRightIcon, ReceiptTextIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LAB_CONFIG } from "@/lib/lab/config";
import { isDone, money, type LabState } from "@/lib/lab/donations";
import { cn } from "@/lib/utils";
import { BrandLogos, Eyebrow } from "./brand";
import { MilestoneProgress } from "./milestone-progress";

interface Props {
  state: LabState;
  allDone: boolean;
  amount: string;
  onAmount: (v: string) => void;
  onContinue: () => void;
  onRecordExisting: () => void;
  invalid: boolean;
}

export const parseAmount = (v: string) =>
  Math.round(Number(v.replace(/[^\d]/g, "")) || 0);

/**
 * The left-hand panel: logos, title and the donation controls in one full-height card.
 * On phones it becomes a bottom sheet with just the title and controls.
 */
export const DonateCard = forwardRef<HTMLInputElement, Props>(
  function DonateCard(
    { state, allDone, amount, onAmount, onContinue, onRecordExisting, invalid },
    inputRef,
  ) {
    const itemsDone = [...state.units.values()].filter(isDone).length;
    return (
      <Card className="relative z-20 mx-2 mb-2 gap-0 rounded-3xl border border-border/80 bg-white py-0 shadow-none animate-rise [animation-delay:.45s] md:mx-auto md:mb-6 md:w-full md:max-w-xl lg:fixed lg:inset-y-5 lg:left-5 lg:m-0 lg:w-100 lg:max-w-none">
        <CardContent className="flex h-full flex-col gap-5 overflow-y-auto p-5 md:p-8 scrollbar-none">
          {/* brand + title */}
          <div className="flex flex-col">
            <BrandLogos
              size={56}
              className="mb-7 hidden lg:flex [@media(max-height:760px)]:mb-4"
            />
            <Eyebrow className="hidden lg:inline-flex">
              Media lab fundraiser
            </Eyebrow>
            <h1 className="display-title text-[22px] md:mt-2.5 md:text-[34px] [&>span]:block [&>span]:whitespace-nowrap">
              {allDone ? (
                <>
                  <span>Thank you. Our</span>{" "}
                  <span>
                    <span className="text-primary">media lab</span> is ready.
                  </span>
                </>
              ) : (
                <>
                  <span>{`Contribute to the`}</span>{" "}
                  <span>
                    <span className="text-primary">
                      {`Crusaders' Media Unit`}
                    </span>{" "}
                    <br />
                    {`equipment upgrade.`}
                  </span>
                </>
              )}
            </h1>
            <p className="mt-3 hidden text-sm leading-relaxed text-muted-foreground md:block [@media(max-height:820px)]:hidden!">
              {allDone
                ? "Every item on our list was funded by people like you. See everyone who made it happen on the supporters page."
                : "Our student media unit has a room, but no cameras yet. Give any amount, or sponsor a whole item, and watch it arrive in the lab."}
            </p>
          </div>

          <div className="hidden flex-1 lg:block" />

          {/* donation */}
          <div className="flex flex-col gap-4">
            <MilestoneProgress
              total={state.total}
              itemsDone={itemsDone}
              itemsTotal={state.units.size}
            />

            <div className="grid gap-2">
              <Label htmlFor="amount" className="text-[13px] font-semibold">
                How much would you like to give?
              </Label>
              <div
                className={cn(
                  "flex h-12 items-center gap-2 rounded-xl border border-input px-4 transition-colors duration-300 focus-within:border-primary",
                  invalid && "animate-[shake_.4s] border-destructive",
                )}
              >
                <span className="text-sm font-semibold text-muted-foreground">
                  {LAB_CONFIG.currency}
                </span>
                <Input
                  ref={inputRef}
                  id="amount"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="Enter amount"
                  value={amount}
                  onChange={(e) => {
                    const raw = e.target.value.replace(/[^\d]/g, "");
                    onAmount(
                      raw
                        ? new Intl.NumberFormat("en-US").format(Number(raw))
                        : "",
                    );
                  }}
                  onKeyDown={(e) => e.key === "Enter" && onContinue()}
                  className="figures h-11 border-0 px-0 text-base font-semibold shadow-none focus-visible:ring-0"
                />
              </div>
              <p
                className={cn(
                  "text-xs text-muted-foreground",
                  invalid && "text-destructive",
                )}
              >
                Any amount from {money(LAB_CONFIG.minAmount)}
              </p>
            </div>

            <Button
              onClick={onContinue}
              className="h-12 rounded-full text-[15px] font-semibold transition-all duration-300 ease-soft hover:-translate-y-0.5 hover:bg-purple-dark hover:shadow-[0_8px_20px_-8px_rgba(96,0,75,.55)]"
            >
              Continue to Donate <ArrowRightIcon />
            </Button>

            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[12.5px] text-muted-foreground">
              <span className="hidden md:inline">
                Or{" "}
                <b className="font-semibold text-foreground">
                  sponsor a whole item
                </b>
                : tap a dot
              </span>
              <button
                type="button"
                onClick={onRecordExisting}
                className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline"
              >
                <ReceiptTextIcon className="size-3.5" /> Already deposited?
                Record it
              </button>
            </div>
            <div className="mt-2 text-left text-xs text-muted-foreground">
              <p>Questions?</p>
              <p className="flex flex-wrap justify-start gap-x-3">
                {LAB_CONFIG.contact.map((c) => (
                  <span key={c}>{c}</span>
                ))}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  },
);
