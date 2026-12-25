import { Input, InputGroup } from "@cyberos/ui";
import { LoaderCircle, RefreshCw, Search } from "lucide-react";
import type { FormEventHandler } from "react";
import { PanelHeaderAction } from "../workspace/PanelHeader.js";

export function MediaRefreshAction({ label, busy, onRefresh, tvFocusable, mobilePrimary }: {
  label: string;
  busy: boolean;
  mobilePrimary: boolean;
  onRefresh: () => void;
  tvFocusable?: boolean;
}) {
  return (
    <PanelHeaderAction
      data-tv-focusable={tvFocusable} label={label} disabled={busy}
      aria-busy={busy || undefined} mobilePrimary={mobilePrimary} onClick={onRefresh}
    >
      {busy ? <LoaderCircle className="is-spinning" size={17} aria-hidden="true" /> : <RefreshCw size={17} />}
    </PanelHeaderAction>
  );
}

export function MediaSearchField({ label, value, onChange, onSubmit, tvFocusable }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onSubmit?: FormEventHandler<HTMLFormElement>;
  tvFocusable?: boolean;
}) {
  return (
    <form className="search" onSubmit={onSubmit ?? ((event) => event.preventDefault())}>
      <InputGroup leading={<Search size={17} aria-hidden="true" />}>
        <Input
          type="search" data-tv-focusable={tvFocusable} value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={label} aria-label={label}
        />
      </InputGroup>
    </form>
  );
}
