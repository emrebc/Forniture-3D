import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  createContext,
  useContext,
  useId,
} from "react";
import type { ReactNode } from "react";
import { X, Check, Palette } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { num } from "./catalog";

export function Icon({
  label,
  action,
  icon: Glyph,
  active,
  disabled,
  extra = "",
}: {
  label: string;
  action: () => void;
  icon: LucideIcon;
  active?: boolean;
  disabled?: boolean;
  extra?: string;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      onClick={action}
      disabled={disabled}
      className={"icon " + (active ? "on " : "") + extra}
    >
      <Glyph />
    </button>
  );
}
export function Dialog({
  close,
  title,
  children,
}: {
  close: () => void;
  title: string;
  children: ReactNode;
}) {
  const el = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = el.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={el}
      className="modal"
      onCancel={close}
      aria-label={title}
      onMouseDown={(e) => {
        if (e.target === el.current) close();
      }}
    >
      <div className="modalbody">
        <div className="row">
          <h2>{title}</h2>
          <Icon icon={X} label="Kapat" action={close} />
        </div>
        {children}
      </div>
    </dialog>
  );
}
export const Validation = createContext<
  React.Dispatch<React.SetStateAction<string[]>> | undefined
>(undefined);
export function Field({
  label,
  value,
  onChange,
  min = 0.1,
  max = 100000,
  unit = "cm",
  step = 0.1,
  disabled = false,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
  unit?: string;
  step?: number;
  disabled?: boolean;
}) {
  const [text, setText] = useState(String(num(value)));
  useLayoutEffect(() => setText(String(num(value))), [value]);
  const id = useId(),
    report = useContext(Validation);
  const n = Number(text.trim().replace(",", ".")),
    invalid =
      !/^-?(?:\d+([,.]\d*)?|[,.]\d+)$/.test(text.trim()) ||
      !Number.isFinite(n) ||
      n < min ||
      n > max ||
      (step === 1 && !Number.isInteger(n));
  useEffect(() => {
    if (invalid && report) {
      report((old) => [...old, id]);
      return () => report((old) => old.filter((k) => k !== id));
    }
  }, [invalid, report, id]);
  return (
    <label className="field">
      <span>{label}</span>
      <span className={"inputrow " + (invalid ? "invalid" : "")}>
        <input
          aria-label={label}
          aria-invalid={invalid}
          inputMode="decimal"
          disabled={disabled}
          value={text}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => {
            if (invalid) return;
            if (n !== num(value)) onChange(n);
            setText(String(num(value)));
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (!invalid) e.currentTarget.blur();
            } else if (e.key === "Escape") {
              e.stopPropagation();
              setText(String(num(value)));
            } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
              e.preventDefault();
              setText(
                String(
                  Math.max(
                    min,
                    Math.min(
                      max,
                      num(
                        n +
                          (e.key === "ArrowUp" ? 1 : -1) *
                            (e.shiftKey ? 10 : 1),
                      ),
                    ),
                  ),
                ),
              );
            }
          }}
        />
        {unit}
      </span>
      {invalid && (
        <small>
          {min}–{max} {step === 1 ? "tam sayı" : ""}
        </small>
      )}
    </label>
  );
}
export function ColorInput({
  value,
  initial,
  label,
  onChange,
}: {
  value: string | undefined;
  initial: string;
  label: string;
  onChange: (color: string) => void;
}) {
  const picker = useRef<HTMLInputElement>(null);
  // Native color controls report many intermediate input events while dragging.
  // A single change event commits the color and creates one undo entry.
  useLayoutEffect(() => {
    const el = picker.current!;
    const commitColor = () => {
      if (el.value !== value) onChange(el.value);
    };
    el.addEventListener("change", commitColor);
    return () => el.removeEventListener("change", commitColor);
  }, [value, onChange]);
  return (
    <input
      key={value}
      ref={picker}
      type="color"
      aria-label={label}
      defaultValue={value ?? initial}
    />
  );
}

export function Colors({
  label,
  value,
  change,
  colors = [
    "#ddc7ab",
    "#869078",
    "#bd734c",
    "#a67a54",
    "#536276",
    "#464342",
    "#eee9db",
  ],
}: {
  label: string;
  value: string | undefined;
  change: (s: string) => void;
  colors?: string[];
}) {
  return (
    <div className="color-set">
      <div className="row">
        <strong>{label}</strong>
        <span className="muted">
          {value?.toUpperCase() ?? "Farklı renkler"}
        </span>
      </div>
      <div className="swatches">
        {colors.map((c) => (
          <button
            key={c}
            onClick={() => change(c)}
            title={c}
            aria-label={label + " " + c}
            style={{ background: c }}
            aria-pressed={value === c}
            className={value === c ? "chosen" : ""}
          >
            {value === c && <Check />}
          </button>
        ))}
        <label title="Özel renk">
          <Palette />
          <ColorInput
            label={label + " özel renk"}
            value={value}
            initial="#f2ece1"
            onChange={change}
          />
        </label>
      </div>
    </div>
  );
}
