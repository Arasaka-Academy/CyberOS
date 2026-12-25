/**
 * [INPUT]: 数值范围、步长、可空标记与说明。
 * [OUTPUT]: 带关联标签和可选帮助提示的数字输入框。
 * [POS]: 照片与下载设置共用的数值字段。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Field, Input } from "@cyberos/ui";
import { useId } from "react";
import { HelpTip } from "../common/HelpTip.js";

export function SettingsNumberField({
  label,
  help,
  value,
  min,
  max,
  step = 1,
  nullable = false,
  onChange
}: {
  label: string;
  help?: string;
  value: number | null;
  min: number;
  max: number;
  step?: number;
  nullable?: boolean;
  onChange: (value: number | null) => void;
}) {
  const id = useId();
  return (
    <Field className="settings-preference-field" htmlFor={id} label={label} help={help ? <HelpTip label={label} content={help} /> : null}>
      <Input
        id={id}
        type="number"
        value={value ?? ""}
        min={min}
        max={max}
        step={step}
        placeholder={nullable ? "-" : undefined}
        onChange={(event) => {
          const next = event.target.value;
          onChange(next === "" && nullable ? null : Number(next));
        }}
      />
    </Field>
  );
}
