"use client";

import { CalendarDays } from "lucide-react";
import { enUS, gu, hi } from "date-fns/locale";
import type { DateRange } from "react-day-picker";
import { Button } from "@/components/ui/Button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export interface DateRangePickerLabels {
  today: string;
  lastDays: (count: number) => string;
  custom: string;
  clear: string;
}

export function DateRangePicker({
  label,
  from,
  to,
  onChange,
  locale,
  labels,
}: {
  label: string;
  from?: Date;
  to?: Date;
  onChange: (range: DateRange | undefined) => void;
  locale: string;
  labels: DateRangePickerLabels;
}) {
  const calendarLocale = locale === "gu" ? gu : locale === "hi" ? hi : enUS;
  const rangeLabel = from ? `${from.toLocaleDateString(locale)} – ${(to ?? from).toLocaleDateString(locale)}` : label;
  const chooseDays = (days: number) => {
    const end = new Date();
    const start = new Date();
    start.setDate(start.getDate() - days + 1);
    onChange({ from: start, to: end });
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" aria-label={`${label}: ${rangeLabel}`} className="min-h-10 max-w-full justify-start"><CalendarDays aria-hidden="true" className="h-4 w-4 shrink-0" /><span className="truncate">{rangeLabel}</span></Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto max-w-[calc(100vw-2rem)] p-3">
        <div className="mb-2 flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="outline" onClick={() => { const today = new Date(); onChange({ from: today, to: today }); }}>{labels.today}</Button>
          {[7, 30].map((days) => <Button type="button" key={days} size="sm" variant="outline" onClick={() => chooseDays(days)}>{labels.lastDays(days)}</Button>)}
          <Button type="button" size="sm" variant="outline" onClick={() => onChange(undefined)}>{labels.custom}</Button>
        </div>
        <Calendar mode="range" locale={calendarLocale} numberOfMonths={1} selected={{ from, to }} onSelect={onChange} />
        {(from || to) && <div className="flex justify-end"><Button type="button" size="sm" variant="ghost" onClick={() => onChange(undefined)}>{labels.clear}</Button></div>}
      </PopoverContent>
    </Popover>
  );
}
