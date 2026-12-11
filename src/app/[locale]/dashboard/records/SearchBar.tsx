"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import type { CategoryFilter } from "./types";
import s from "./records.module.css";

export default function SearchBar({
  q, date, category, placeholder, clearLabel, dateLabel, clearDateLabel, source,
}: {
  source: "zuwara" | "d4h";
  q: string;
  date: string;
  dateLabel: string;
  clearDateLabel: string;
  category: CategoryFilter;
  placeholder: string;
  clearLabel: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [value, setValue] = useState(q);
  const [selectedDate, setSelectedDate] = useState(date);
  const first = useRef(true);

  // debounced search -> URL (keeps the category, resets the page)
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const id = setTimeout(() => {
      const u = new URLSearchParams({ source });
      if (category !== "all") u.set("category", category);
      if (value.trim()) u.set("q", value.trim());
      if (selectedDate) u.set("date", selectedDate);
      const qs = u.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    }, 350);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, selectedDate]);

  return (
    <div className={s.searchTools}>
      <div className={s.search}>
        <span className={s.searchIcon} aria-hidden="true"><Search size={17} /></span>
        <input
          type="search"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={placeholder}
          aria-label={placeholder}
        />
        {value && (
          <button type="button" className={s.clear} onClick={() => setValue("")} aria-label={clearLabel}>
            <X size={15} />
          </button>
        )}
      </div>
      <div className={s.dateFilter}>
        <label>
          <span>{dateLabel}</span>
          <input type="date" value={selectedDate} onChange={event => setSelectedDate(event.target.value)} />
        </label>
        {selectedDate && <button type="button" className={s.clear} onClick={() => setSelectedDate("")} aria-label={clearDateLabel}>
          <X size={15} aria-hidden="true" />
        </button>}
      </div>
    </div>
  );
}
