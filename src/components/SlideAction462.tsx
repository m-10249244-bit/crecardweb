import React, { useCallback, useEffect, useRef, useState } from 'react';

interface SlideAction462Props {
  label?: string;
  doneLabel?: string;
  liveDoneText?: string;
  ariaLabel?: string;
  disabled?: boolean;
  resetDelayMs?: number;
  onComplete: () => void | boolean | Promise<void | boolean>;
}

const TRACK_W = 280;
const THUMB_W = 52;
const PAD = 4;
const MAX_X = TRACK_W - THUMB_W - PAD * 2;
const DONE_W = 172;

export function SlideAction462({
  label = 'Slide to draw',
  doneLabel = 'Confirmed',
  liveDoneText = 'Action confirmed',
  ariaLabel,
  disabled = false,
  resetDelayMs = 2200,
  onComplete,
}: SlideAction462Props) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const thumbRef = useRef<HTMLDivElement | null>(null);
  const liveRef = useRef<HTMLParagraphElement | null>(null);

  const [phase, setPhase] = useState<'idle' | 'run' | 'done' | 'back'>('idle');
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const stateRef = useRef({
    x: 0,
    v: 0,
    target: 0,
    raf: 0,
    drag: null as null | {
      x0: number;
      b: number;
      k: number;
      lx: number;
      lt: number;
      vel: number;
    },
    done: false,
    tBack: 0,
    tIdle: 0,
  });

  const paint = useCallback((xr: number) => {
    const root = rootRef.current;
    const th = thumbRef.current;
    if (!root || !th) return;

    const px = Math.max(0, Math.min(MAX_X, xr));
    const q = Math.min(0.16, Math.max(0, -xr) / 36);
    const p = px / MAX_X;

    root.style.setProperty('--u462-x', `${px.toFixed(2)}px`);
    root.style.setProperty('--u462-p', p.toFixed(3));
    th.style.setProperty('--u462-qx', (1 - q).toFixed(3));
    th.style.setProperty('--u462-qy', (1 + q * 0.5).toFixed(3));
    th.setAttribute('aria-valuenow', String(Math.round(p * 100)));
  }, []);

  const reset = useCallback(() => {
    const s = stateRef.current;
    const th = thumbRef.current;
    const live = liveRef.current;
    if (!rootRef.current) return;

    s.done = false;
    s.x = 0;
    s.v = 0;
    s.target = 0;
    setPhase('back');
    paint(0);
    if (th) th.removeAttribute('aria-valuetext');
    if (live) live.textContent = '';

    const rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.clearTimeout(s.tIdle);
    window.setTimeout(() => {
      setPhase((prev) => (prev === 'back' ? 'idle' : prev));
    }, rm ? 0 : 700);
  }, [paint]);

  const finish = useCallback(() => {
    const s = stateRef.current;
    if (s.done) return;

    s.done = true;
    window.cancelAnimationFrame(s.raf);
    s.raf = 0;
    setPhase('done');
    s.x = DONE_W - THUMB_W - PAD * 2;
    paint(s.x);

    if (thumbRef.current) {
      thumbRef.current.setAttribute('aria-valuetext', 'done');
    }
    if (liveRef.current) {
      liveRef.current.textContent = liveDoneText;
    }

    const maybePromise = onCompleteRef.current();
    const rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    window.clearTimeout(s.tBack);
    Promise.resolve(maybePromise)
      .then((res) => {
        if (res === false) {
          s.tBack = window.setTimeout(reset, rm ? 120 : 280);
        } else {
          s.tBack = window.setTimeout(reset, rm ? 1200 : resetDelayMs);
        }
      })
      .catch(() => {
        s.tBack = window.setTimeout(reset, rm ? 120 : 280);
      });
  }, [liveDoneText, paint, reset, resetDelayMs]);

  const frame = useCallback(() => {
    const s = stateRef.current;
    s.raf = 0;
    if (!rootRef.current?.isConnected) return;

    for (let i = 0; i < 4; i += 1) {
      const a = 260 * (s.target - s.x) - 15 * s.v;
      s.v += a / 240;
      s.x += s.v / 240;
    }
    paint(s.x);

    if (s.target >= MAX_X && !s.drag && !s.done && s.x >= MAX_X - 0.5) {
      finish();
      return;
    }
    if (Math.abs(s.target - s.x) < 0.05 && Math.abs(s.v) < 0.05) {
      s.x = s.target;
      s.v = 0;
      paint(s.x);
      if (s.target >= MAX_X && !s.done && !s.drag) {
        finish();
      }
      return;
    }

    s.raf = window.requestAnimationFrame(frame);
  }, [finish, paint]);

  const go = useCallback(
    (t: number) => {
      const s = stateRef.current;
      s.target = t;
      const rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (rm) {
        s.x = t;
        s.v = 0;
        paint(s.x);
        if (t >= MAX_X && !s.done && !s.drag) {
          finish();
        }
        return;
      }
      if (!s.raf) {
        s.raf = window.requestAnimationFrame(frame);
      }
    },
    [finish, frame, paint]
  );

  useEffect(() => {
    paint(0);
    const s = stateRef.current;
    return () => {
      window.cancelAnimationFrame(s.raf);
      window.clearTimeout(s.tBack);
      window.clearTimeout(s.tIdle);
    };
  }, [paint]);

  useEffect(() => {
    if (disabled) {
      const s = stateRef.current;
      window.cancelAnimationFrame(s.raf);
      s.raf = 0;
      s.drag = null;
      s.done = false;
      s.x = 0;
      s.v = 0;
      s.target = 0;
      setPhase('idle');
      paint(0);
    }
  }, [disabled, paint]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = stateRef.current;
    if (disabled || e.button !== 0 || s.done) return;
    const root = rootRef.current;
    const th = thumbRef.current;
    if (!root || !th) return;

    const r = root.getBoundingClientRect();
    s.drag = {
      x0: e.clientX,
      b: s.x,
      k: root.offsetWidth / (r.width || 1),
      lx: e.clientX,
      lt: performance.now(),
      vel: 0,
    };
    window.cancelAnimationFrame(s.raf);
    s.raf = 0;
    s.v = 0;
    setPhase('run');
    window.clearTimeout(s.tIdle);
    try {
      th.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic event pointer capture warnings
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = stateRef.current;
    if (!s.drag || disabled) return;

    const now = performance.now();
    const dt = Math.max(1, now - s.drag.lt);
    s.drag.vel =
      s.drag.vel * 0.6 + (((e.clientX - s.drag.lx) * s.drag.k) / dt) * 0.4;
    s.drag.lx = e.clientX;
    s.drag.lt = now;

    const raw = s.drag.b + (e.clientX - s.drag.x0) * s.drag.k;
    s.x =
      raw < 0
        ? raw * 0.25
        : raw > MAX_X
        ? MAX_X + (raw - MAX_X) * 0.15
        : raw;
    paint(s.x);

    if (raw >= MAX_X) {
      s.drag = null;
      s.target = s.x;
      go(MAX_X);
    }
  };

  const handlePointerUp = () => {
    const s = stateRef.current;
    if (!s.drag) return;
    const fling = s.drag.vel * 160;
    s.drag = null;
    setPhase((prev) => (prev === 'run' ? 'idle' : prev));
    if (s.x + fling >= MAX_X * 0.9) {
      go(MAX_X);
    } else {
      go(0);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const s = stateRef.current;
    if (disabled || s.done) return;

    const k = e.key;
    const step = MAX_X / 4;

    if (k === 'Enter' || k === ' ' || k === 'End') {
      e.preventDefault();
      go(MAX_X);
      return;
    }
    if (k === 'ArrowRight' || k === 'ArrowUp') {
      e.preventDefault();
      go(Math.min(MAX_X, s.target + step));
    } else if (k === 'ArrowLeft' || k === 'ArrowDown' || k === 'Home') {
      e.preventDefault();
      go(k === 'Home' ? 0 : Math.max(0, s.target - step));
    } else {
      return;
    }

    window.clearTimeout(s.tIdle);
    s.tIdle = window.setTimeout(() => {
      if (rootRef.current?.isConnected && !stateRef.current.done && stateRef.current.target < MAX_X) {
        go(0);
      }
    }, 1600);
  };

  const stateClass =
    phase === 'run'
      ? 'is-run'
      : phase === 'done'
      ? 'is-done'
      : phase === 'back'
      ? 'is-back'
      : '';

  return (
    <div
      ref={rootRef}
      className={`ux u462 ${stateClass} ${disabled ? 'is-disabled' : ''}`}
    >
      <div className="u462-tr">
        <i className="u462-fill" />
        <span className="u462-lb u462-sh" aria-hidden="true">
          {label}
        </span>
        <span className="u462-lb u462-ok" aria-hidden="true">
          {doneLabel}
        </span>
        <div
          ref={thumbRef}
          className="u462-th"
          role="slider"
          tabIndex={disabled ? -1 : 0}
          aria-label={ariaLabel || label}
          aria-disabled={disabled}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={0}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onKeyDown={handleKeyDown}
        >
          <svg className="u462-ar" viewBox="0 0 24 24" aria-hidden="true">
            <path d="m9 6 6 6-6 6" />
            <path d="m4 7 5 5-5 5" transform="translate(-1 0)" />
          </svg>
          <svg className="u462-ck" viewBox="0 0 24 24" aria-hidden="true">
            <path d="m5.5 12.5 4.5 4.5 8.5-9.5" />
          </svg>
        </div>
        <i className="u462-ring" />
      </div>
      <p ref={liveRef} className="u462-live" role="status" />
    </div>
  );
}
