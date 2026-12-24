"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Clock3, Link2 } from "lucide-react";

const samples = [
  {
    title: "Q1 product launch",
    code: "q1Lnch1",
    values: [15, 29, 24, 47, 36, 56, 78],
    expiry: "3 days",
  },
  {
    title: "Developer quickstart",
    code: "apiDocs",
    values: [13, 25, 48, 31, 58, 50, 67],
    expiry: "Never",
  },
  {
    title: "Growth webinar",
    code: "webnr26",
    values: [6, 15, 32, 26, 50, 76, 63],
    expiry: "5 days",
  },
];

const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function TrafficPreview() {
  const [selection, select] = useState(0);
  const [active, inspect] = useState<number | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const current = samples[selection]!;
  const total = current.values.reduce((sum, n) => sum + n, 0);
  const index = active ?? 6;
  const path = current.values
    .map((n, i, all) =>
      i === 0
        ? `M 0 ${160 - n * 1.8}`
        : `C ${i * 70 - 35} ${160 - all[i - 1]! * 1.8} ${i * 70 - 35} ${160 - n * 1.8} ${i * 70} ${160 - n * 1.8}`,
    )
    .join(" ");

  useEffect(() => {
    if (!menuOpen) return;
    function onPointerDown(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  return (
    <div className="stage">
      <svg className="contours" viewBox="0 0 640 520" aria-hidden="true">
        {Array.from({ length: 26 }, (_, i) => (
          <path
            key={i}
            d={`M -32 ${250 + i * 7} C 140 ${450 + i * 5}, 260 ${95 + i * 11}, 390 ${94 + i * 12} S 598 ${100 + i * 9}, 705 ${-75 + i * 14}`}
            fill="none"
            stroke="#0b3048"
            opacity=".24"
            strokeWidth="1.2"
          />
        ))}
      </svg>

      <section className="sample" aria-label="Interactive example with sample data">
        <header>
          <div>
            <small>Weekly visits</small>
            <strong>{total.toLocaleString("en-US")}</strong>
          </div>
          <span>Sample data</span>
        </header>

        <div className="chart">
          <svg
            role="img"
            viewBox="-8 0 436 166"
            aria-label={days.map((d, i) => `${d} ${current.values[i]}`).join(", ")}
          >
            <defs>
              <linearGradient id="lp-area" x1="0" y1="0" x2="0" y2="1">
                <stop stopColor="#8db9f0" stopOpacity=".36" />
                <stop offset="1" stopColor="#8db9f0" stopOpacity=".02" />
              </linearGradient>
            </defs>
            {[16, 64, 112, 160].map((n) => (
              <path key={n} d={`M0 ${n}H420`} stroke="#d8e3df" strokeDasharray="3 5" />
            ))}
            <path d={`${path} L420 160 H0 Z`} fill="url(#lp-area)" />
            <path d={path} fill="none" stroke="#0b3048" strokeWidth="3.2" strokeLinecap="round" />
            <path
              d={`M${index * 70} ${160 - current.values[index]! * 1.8} V160`}
              stroke="#0b3048"
              strokeDasharray="4 4"
            />
            <circle
              cx={index * 70}
              cy={160 - current.values[index]! * 1.8}
              r="6"
              stroke="#fff"
              strokeWidth="3"
              fill="#0b3048"
            />
          </svg>
          <div className="chart-days" onMouseLeave={() => inspect(null)}>
            {days.map((day, i) => (
              <button
                key={day}
                type="button"
                onMouseEnter={() => inspect(i)}
                onFocus={() => inspect(i)}
                onBlur={() => inspect(null)}
                onClick={() => inspect(i)}
                aria-label={`${day} ${current.values[i]} visits`}
              >
                {active === i ? current.values[i] : day}
              </button>
            ))}
          </div>
        </div>

        <div className="sample-foot">
          <Link2 size={18} strokeWidth={1.6} />
          <code className="font-mono">/r/{current.code}</code>
          <span>
            <Clock3 size={15} strokeWidth={1.6} />
            {current.expiry === "Never" ? "No expiry" : `Expires in ${current.expiry}`}
          </span>
        </div>
      </section>

      <div ref={dropdownRef} className="sample-select-wrap">
        <button
          type="button"
          className="sample-select"
          aria-haspopup="listbox"
          aria-expanded={menuOpen}
          aria-label="Choose example link"
          onClick={() => setMenuOpen((prev) => !prev)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              if (!menuOpen) {
                setMenuOpen(true);
              } else {
                select((prev) => (prev + 1) % samples.length);
                inspect(null);
              }
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              if (!menuOpen) {
                setMenuOpen(true);
              } else {
                select((prev) => (prev - 1 + samples.length) % samples.length);
                inspect(null);
              }
            }
          }}
        >
          <span className="swatch">
            <Link2 size={20} strokeWidth={2} />
          </span>
          <span className="sample-select-text">
            <small>Example link</small>
            <span className="sample-select-value">{current.title}</span>
          </span>
          <ChevronDown
            size={16}
            strokeWidth={1.8}
            className={`sample-chevron ${menuOpen ? "open" : ""}`}
          />
        </button>

        {menuOpen ? (
          <ul role="listbox" aria-label="Example links" className="sample-menu animate-fade-in">
            {samples.map((item, i) => {
              const isSelected = i === selection;
              return (
                <li key={item.code} role="presentation">
                  <button
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={`sample-option ${isSelected ? "selected" : ""}`}
                    onClick={() => {
                      select(i);
                      inspect(null);
                      setMenuOpen(false);
                    }}
                  >
                    <span className="sample-option-meta">
                      <span className="sample-option-title">{item.title}</span>
                      <span className="sample-option-code">/r/{item.code}</span>
                    </span>
                    {isSelected ? (
                      <Check size={15} strokeWidth={2.2} className="sample-option-check" />
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
