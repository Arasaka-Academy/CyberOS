/**
 * [INPUT]: 数值、范围、步长和更改回调。
 * [OUTPUT]: 带关联标签的非空数值字段。
 * [POS]: 监控配置、告警阈值和索引设置共用，保留各表单的步长。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Field, Input } from "@cyberos/ui";
import type { ReactNode } from "react";

export function NumberField({ label, value, min, max, step, className, onChange }: {
  label: ReactNode;
  value: number;
  min?: number;
  max?: number;
  step?: number | "any";
  className?: string;
  onChange: (value: number) => void;
}) {
  return (
    <Field className={className} label={label}>
      <Input type="number" value={value} min={min} max={max} step={step} onChange={event => onChange(Number(event.target.value))} />
    </Field>
  );
}
