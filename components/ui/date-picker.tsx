"use client";

import * as React from "react";
import { DayPicker } from "react-day-picker";
import { format } from "date-fns";
import { enUS, es } from "date-fns/locale";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from "lucide-react";

import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { isPeakSeasonCalendarDate } from "@/lib/booking-rules";

type DatePickerProps = {
  value?: string;
  onChange: (isoDate: string) => void;
  placeholder?: string;
  lang?: "en" | "es";
  minDate?: Date;
  className?: string;
  /**
   * Public booking surfaces pass true so Dec 22–30 (sold out online)
   * shows greyed-out in the calendar. Admin surfaces leave it off —
   * Diego accepts those dates manually.
   */
  disablePeakSeason?: boolean;
};

export function DatePicker({
  value,
  onChange,
  placeholder,
  lang = "en",
  minDate,
  className,
  disablePeakSeason = false,
}: DatePickerProps) {
  const [open, setOpen] = React.useState(false);

  const selected = value ? new Date(value + "T00:00:00") : undefined;
  const locale = lang === "es" ? es : enUS;
  const today = minDate ?? new Date(new Date().setHours(0, 0, 0, 0));

  // Bookable range: from today up to 2 years out. Most tourism
  // bookings happen 1-6 months ahead; capping at 2 years keeps the
  // year-dropdown short and the picker fast.
  const startMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  const endMonth = new Date(today.getFullYear() + 2, 11, 31);

  const display = selected
    ? format(selected, "PPP", { locale })
    : placeholder ?? (lang === "es" ? "Selecciona una fecha" : "Pick a date");

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            "flex h-12 w-full items-center justify-start gap-2 rounded-md border border-slate-300 bg-white px-3 text-left text-slate-900 transition-colors hover:border-orange-400 focus:border-orange-600 focus:outline-none",
            !selected && "text-slate-500",
            className
          )}
        >
          <CalendarIcon size={16} className="text-orange-600 shrink-0" />
          <span className="truncate">{display}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-3">
        <DayPicker
          mode="single"
          selected={selected}
          // Reopen on the month of the chosen date (e.g. January 2027)
          // instead of jumping back to the current month.
          defaultMonth={selected}
          onSelect={(date) => {
            if (!date) return;
            const iso = format(date, "yyyy-MM-dd");
            onChange(iso);
            setOpen(false);
          }}
          disabled={
            disablePeakSeason
              ? [{ before: today }, (d: Date) => isPeakSeasonCalendarDate(d)]
              : { before: today }
          }
          locale={locale}
          showOutsideDays
          // Month + year dropdowns so customers booking far ahead (e.g.
          // Christmas trip in Dec 2026 from May 2026) can jump straight
          // to the target month without ~7 next-arrow clicks.
          captionLayout="dropdown"
          startMonth={startMonth}
          endMonth={endMonth}
          // Prev/next month arrows on either side of the dropdowns. In
          // December the month dropdown greys out Jan–Nov until the year
          // is switched to the next one, and many visitors never find
          // that step ("the app doesn't give me the option for January").
          // "around" renders the two buttons as siblings of the caption
          // (no overlap with the dropdowns, unlike the default nav).
          navLayout="around"
          // Explicit chevron icons for the prev/next month nav. Without
          // this, react-day-picker v9 renders un-styled default arrows
          // that disappear against the dark popover background.
          components={{
            Chevron: ({ orientation }) =>
              orientation === "left" ? (
                <ChevronLeft size={18} aria-hidden="true" />
              ) : (
                <ChevronRight size={18} aria-hidden="true" />
              ),
          }}
          classNames={{
            months: "flex flex-col gap-4",
            // 3-column grid: header row = [prev] [month ▾ year ▾] [next],
            // and the day grid spans all three columns below. A grid (not
            // flex-wrap) keeps the popover as narrow as the day grid.
            month: "grid grid-cols-[auto_1fr_auto] items-center gap-y-3",
            month_caption: "min-w-0 flex justify-center items-center h-9",
            // The dropdowns already say the month and year; the text
            // label stays sr-only so screen readers still announce
            // 'July 2027' without showing it twice.
            caption_label: "sr-only",
            dropdowns: "flex items-center justify-center gap-2",
            dropdown_root: "relative",
            dropdown:
              "h-8 px-2 pr-7 rounded-md bg-orange-50 border border-slate-200 text-orange-600 text-sm font-semibold appearance-none cursor-pointer hover:bg-orange-50 focus:outline-none focus:border-orange-600",
            months_dropdown: "",
            years_dropdown: "",
            button_previous:
              "h-8 w-8 shrink-0 inline-flex items-center justify-center rounded-md text-orange-600 hover:bg-orange-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/50 aria-disabled:opacity-30 aria-disabled:cursor-not-allowed aria-disabled:hover:bg-transparent",
            button_next:
              "h-8 w-8 shrink-0 inline-flex items-center justify-center rounded-md text-orange-600 hover:bg-orange-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/50 aria-disabled:opacity-30 aria-disabled:cursor-not-allowed aria-disabled:hover:bg-transparent",
            month_grid: "col-span-3 w-full border-collapse",
            weekdays: "flex",
            weekday:
              "w-9 h-9 text-[0.7rem] font-medium text-slate-500 uppercase flex items-center justify-center",
            week: "flex w-full",
            day: "h-9 w-9 text-center text-sm p-0 relative",
            day_button:
              "h-9 w-9 inline-flex items-center justify-center rounded-md text-slate-600 hover:bg-orange-50 hover:text-orange-600 transition-colors",
            selected:
              "[&_button]:bg-orange-600 [&_button]:text-white [&_button]:font-bold [&_button]:hover:bg-orange-700 [&_button]:hover:text-white",
            today: "[&_button]:ring-1 [&_button]:ring-orange-500/50",
            outside: "[&_button]:text-slate-400",
            disabled: "[&_button]:text-slate-400 [&_button]:opacity-40 [&_button]:cursor-not-allowed [&_button]:hover:bg-transparent [&_button]:hover:text-slate-400",
            hidden: "invisible",
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
