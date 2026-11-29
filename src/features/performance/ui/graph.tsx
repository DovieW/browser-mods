import { useEffect, useRef, useState } from "react";
import type { Sample, TabEvent } from "../../../contracts/performance";
import { nearest } from "../domain/history";

export const colors = ["#58a6ff", "#5ed6a1", "#eab869", "#bda0ff"];

export type Trace = {
  label: string;
  color: string;
  value: (sample: Sample) => number | null;
};

export function Graph({
  samples,
  events,
  traces,
  start,
  end,
  max,
  format,
}: {
  samples: Sample[];
  events: TabEvent[];
  traces: Trace[];
  start: number;
  end: number;
  max: number;
  format: (value: number) => string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [cursor, setCursor] = useState<number>();
  const overview = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const target = canvas.current;
    const parent = overview.current;
    if (!target || !parent) return;
    function draw() {
      if (!target || !parent) return;
      const width = parent.clientWidth;
      if (!width) return;
      const height = 154;
      const scale = devicePixelRatio || 1;
      target.width = width * scale;
      target.height = height * scale;
      const ctx = target.getContext("2d");
      if (!ctx) return;
      ctx.scale(scale, scale);
      const left = 55,
        right = width - 11,
        top = 9,
        bottom = 129;
      const x = (time: number) =>
        left + ((time - start) / (end - start)) * (right - left);
      ctx.font = "10px system-ui";
      ctx.fillStyle = "#8b949e";
      ctx.strokeStyle = "#30363d";
      ctx.lineWidth = 1;
      for (const fraction of [0, 0.5, 1]) {
        const y = bottom - fraction * (bottom - top);
        ctx.beginPath();
        ctx.moveTo(left, y);
        ctx.lineTo(right, y);
        ctx.stroke();
        ctx.fillText(format(fraction * max), 4, y + 3, left - 6);
      }
      for (const fraction of [0, 0.5, 1]) {
        const time = new Date(start + (end - start) * fraction);
        const seconds = end - start > 86_400_000;
        const label = time.toLocaleString(
          undefined,
          seconds
            ? { month: "short", day: "numeric", hour: "numeric" }
            : { hour: "numeric", minute: "2-digit" },
        );
        ctx.textAlign =
          fraction === 0 ? "left" : fraction === 0.5 ? "center" : "right";
        ctx.fillText(label, left + fraction * (right - left), height - 6);
      }
      ctx.save();
      ctx.beginPath();
      ctx.rect(left, top - 1, right - left + 1, bottom - top + 2);
      ctx.clip();
      for (const event of events) {
        const px = x(event.at);
        ctx.fillStyle = "rgba(234,184,105,.23)";
        ctx.fillRect(px - 1, top, 2, bottom - top);
        const total = event.discarded + event.reactivated + event.confirmed;
        const size = Math.min(13, 3 + Math.log2(1 + total) * 2);
        ctx.fillStyle = colors[2] ?? "#eab869";
        ctx.fillRect(px - 1, bottom - size, 2, size);
      }
      for (const trace of traces) {
        ctx.strokeStyle = trace.color;
        ctx.fillStyle = trace.color;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        let previous: number | undefined;
        for (const sample of samples) {
          const value = trace.value(sample);
          if (value === null) {
            previous = undefined;
            continue;
          }
          const px = x(sample.at);
          const y = bottom - Math.min(1, value / max) * (bottom - top);
          if (previous === undefined || sample.at - previous > 22_500) {
            ctx.moveTo(px, y);
            ctx.fillRect(px - 1, y - 1, 2, 2);
          } else ctx.lineTo(px, y);
          previous = sample.at;
        }
        ctx.stroke();
      }
      ctx.restore();
    }
    const resize = new ResizeObserver(draw);
    resize.observe(parent);
    draw();
    return () => {
      resize.disconnect();
    };
  }, [samples, events, traces, start, end, max, format]);
  const at = cursor === undefined ? undefined : start + cursor * (end - start);
  const picked = at === undefined ? undefined : nearest(samples, at);
  const event = at === undefined ? undefined : nearest(events, at);
  const nearby =
    event && at !== undefined && Math.abs(event.at - at) <= (end - start) / 100
      ? event
      : undefined;
  const sample =
    picked && at !== undefined && Math.abs(picked.at - at) <= 10_000
      ? picked
      : undefined;
  return (
    <div ref={overview} className="perf-graph">
      <canvas
        ref={canvas}
        aria-hidden="true"
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          setCursor(
            Math.max(
              0,
              Math.min(
                1,
                (e.clientX - box.left - 55) / Math.max(1, box.width - 66),
              ),
            ),
          );
        }}
        onPointerLeave={() => {
          setCursor(undefined);
        }}
      />
      <div className="perf-legend">
        {traces.map((trace) => (
          <span key={trace.label}>
            <i style={{ background: trace.color }} />
            {trace.label}
          </span>
        ))}
        {events.length > 0 && (
          <span>
            <i style={{ background: colors[2] }} />
            Tab events
          </span>
        )}
      </div>
      {at !== undefined && (
        <div className="perf-chart-readout">
          <b>{new Date(sample?.at ?? at).toLocaleString()}</b>
          {sample ? (
            traces.map((trace) => {
              const value = trace.value(sample);
              return (
                <span key={trace.label}>
                  {trace.label} {value === null ? "Unavailable" : format(value)}
                </span>
              );
            })
          ) : (
            <span>No sample at this time</span>
          )}
          {nearby && (
            <span>
              {nearby.discarded} discard transitions · {nearby.reactivated}{" "}
              reloads after discard · {nearby.confirmed} confirmed unloads
            </span>
          )}
        </div>
      )}
    </div>
  );
}
