import {
  useEffect,
  useImperativeHandle,
  useRef,
  type PointerEvent as ReactPointerEvent,
  type Ref,
} from "react";

/**
 * The brand mark as a surface: a field of dots that lights up when an echo
 * passes. Canvas, drawn only while something is moving and on screen.
 */
export type EchoFieldHandle = {
  /** Send one echo from a point in viewport pixels. */
  emit: (clientX: number, clientY: number, strength?: number) => void;
};

type Wave = { x: number; y: number; start: number; strength: number };

const GAP = 22;
const SPEED = 0.42; // px per ms
const RING = 58; // half width of the lit band, px
const LIFE = 3200; // ms
const POINTER_RADIUS = 130;
const POINTER_STEP = 170; // px the pointer travels between two echoes
const MINT = [25, 227, 177];
const AMBER = [245, 165, 36];

export function EchoField({
  ref,
  ambient = false,
  className,
}: {
  ref?: Ref<EchoFieldHandle>;
  /** Send a quiet echo now and then, from the lower left. */
  ambient?: boolean;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const waves = useRef<Wave[]>([]);
  const wake = useRef<() => void>(() => {});

  useImperativeHandle(
    ref,
    () => ({
      emit(clientX, clientY, strength = 1) {
        const box = canvasRef.current?.getBoundingClientRect();
        if (!box) return;
        waves.current.push({
          x: clientX - box.left,
          y: clientY - box.top,
          start: performance.now(),
          strength,
        });
        if (waves.current.length > 7) waves.current.shift();
        wake.current();
      },
    }),
    [],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    const area = canvas?.parentElement;
    const context = canvas?.getContext("2d");
    if (!canvas || !area || !context) return;

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const pointer = { x: -1e4, y: -1e4, glow: 0, target: 0 };
    let lastEcho = { x: -1e4, y: -1e4 };
    let width = 0;
    let height = 0;
    let frame = 0;
    let visible = false;

    const draw = (now: number) => {
      frame = 0;
      context.clearRect(0, 0, width, height);
      waves.current = waves.current.filter((w) => now - w.start < LIFE);
      pointer.glow += (pointer.target - pointer.glow) * 0.12;

      for (let y = GAP / 2; y < height; y += GAP) {
        for (let x = GAP / 2; x < width; x += GAP) {
          let light = 0;
          let warm = 0;
          for (const wave of waves.current) {
            const age = now - wave.start;
            const distance = Math.hypot(x - wave.x, y - wave.y);
            const off = Math.abs(distance - age * SPEED);
            if (off > RING) continue;
            const band = Math.cos((off / RING) * (Math.PI / 2));
            const amount = band * (1 - age / LIFE) * wave.strength;
            light += amount;
            // The echo starts in the mark's amber and turns mint on its way.
            warm += amount * Math.max(0, 1 - distance / 260);
          }
          if (pointer.glow > 0.01) {
            const near = Math.hypot(x - pointer.x, y - pointer.y);
            if (near < POINTER_RADIUS) {
              light += (1 - near / POINTER_RADIUS) * 0.5 * pointer.glow;
            }
          }
          const lit = Math.min(1, light);
          const mix = light > 0 ? Math.min(1, warm / light) : 0;
          const [r, g, b] = MINT.map((c, i) => c + (AMBER[i] - c) * mix);
          const size = 1.6 + lit * 2.4;
          context.fillStyle = `rgba(${r | 0},${g | 0},${b | 0},${0.26 + lit * 0.7})`;
          context.fillRect(x - size / 2, y - size / 2, size, size);
        }
      }

      const settling = Math.abs(pointer.target - pointer.glow) > 0.01;
      if (visible && (waves.current.length > 0 || settling)) schedule();
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };
    wake.current = () => {
      if (still) waves.current = [];
      if (visible) schedule();
    };

    const resize = () => {
      const scale = Math.min(2, window.devicePixelRatio || 1);
      width = area.clientWidth;
      height = area.clientHeight;
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      context.setTransform(scale, 0, 0, scale, 0, 0);
      schedule();
    };
    const resizer = new ResizeObserver(resize);
    resizer.observe(area);

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const box = canvas.getBoundingClientRect();
      pointer.x = event.clientX - box.left;
      pointer.y = event.clientY - box.top;
      pointer.target = 1;
      const travelled = Math.hypot(
        pointer.x - lastEcho.x,
        pointer.y - lastEcho.y,
      );
      if (travelled > POINTER_STEP && !still) {
        lastEcho = { x: pointer.x, y: pointer.y };
        waves.current.push({
          x: pointer.x,
          y: pointer.y,
          start: performance.now(),
          strength: 0.32,
        });
        if (waves.current.length > 7) waves.current.shift();
      }
      schedule();
    };
    const onLeave = () => {
      pointer.target = 0;
      schedule();
    };
    area.addEventListener("pointermove", onMove);
    area.addEventListener("pointerleave", onLeave);

    let timer = 0;
    const echo = () => {
      waves.current.push({
        x: width * 0.08,
        y: height * 0.72,
        start: performance.now(),
        strength: 0.75,
      });
      schedule();
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      window.clearInterval(timer);
      if (!visible) return;
      schedule();
      if (ambient && !still) {
        echo();
        timer = window.setInterval(echo, 7000);
      }
    });
    observer.observe(area);

    return () => {
      cancelAnimationFrame(frame);
      window.clearInterval(timer);
      resizer.disconnect();
      observer.disconnect();
      area.removeEventListener("pointermove", onMove);
      area.removeEventListener("pointerleave", onLeave);
      wake.current = () => {};
    };
  }, [ambient]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 size-full ${className ?? ""}`}
    />
  );
}

/** Echo from where the press landed, unless it was on a control. */
export function echoOnPress(field: EchoFieldHandle | null) {
  return (event: ReactPointerEvent) => {
    if (event.target instanceof Element && event.target.closest("a,button")) {
      return;
    }
    field?.emit(event.clientX, event.clientY);
  };
}
