/**
 * [INPUT]: 会话审批、补充信息请求与决策动作。
 * [OUTPUT]: 审批卡片、确认与凭据输入对话框。
 * [POS]: 密码只从表单读取，补充信息与审批保留独立交互。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Button as UiButton, Checkbox, DialogActions, DialogHeader, Input } from "@cyberos/ui";
import { Bot, Check, Settings, X } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { CapabilityApproval } from "../../api.js";
import { formatTime } from "../../i18n/format.js";
import type { SupportedLocale } from "../../i18n/locale.js";
import { ModalPortal } from "../common/ModalPortal.js";
import { useModalDialog } from "../workspace/useModalDialog.js";

type CapabilityDecisionOptions = { confirmed: boolean; secretInput?: Record<string, string> };
type CapabilitySecretRequirement = {
  name: string;
  label: string;
  description?: string;
  minLength?: number;
  maxLength?: number;
};

export interface ChatApprovalProps {
  activeCapabilityApprovals: CapabilityApproval[];
  locale: SupportedLocale;
  onApproveCapability: (approval: CapabilityApproval, options: CapabilityDecisionOptions) => void;
  onRejectCapability: (approval: CapabilityApproval) => void;
}

export function ChatApprovals({ activeCapabilityApprovals, locale, onApproveCapability, onRejectCapability }: ChatApprovalProps) {
  const { t } = useTranslation();
  const [dialog, setDialog] = useState<CapabilityApproval | null>(null);
  return (
    <>
      {activeCapabilityApprovals.map((approval) => (
        <article key={`capability-approval-${approval.id}`} data-capability-run={approval.run.id} className="message message-assistant message-approval">
          <div className="avatar" aria-hidden="true">
            <Bot size={17} />
          </div>
          <div>
            <header>
              <strong>{t("chat.cyberosAgent")}</strong>
              <span className="message-meta">{t("chat.approvals")}</span>
            </header>
            <ApprovalCard
              approval={approval}
              locale={locale}
              onApproveCapability={onApproveCapability}
              onRejectCapability={onRejectCapability}
              onOpenDialog={setDialog}
            />
          </div>
        </article>
      ))}
      {dialog ? (
        <ApprovalDialog approval={dialog} onClose={() => setDialog(null)} onApproveCapability={onApproveCapability} />
      ) : null}
    </>
  );
}

function ApprovalCard({ approval, locale, onApproveCapability, onRejectCapability, onOpenDialog }: Pick<
  ChatApprovalProps, "locale" | "onApproveCapability" | "onRejectCapability"
> & { approval: CapabilityApproval; onOpenDialog: (approval: CapabilityApproval) => void }) {
  const { t } = useTranslation();
  const proposal = approval.proposal;
  const request = isRecord(proposal.request) ? proposal.request : null;
  const changes = proposal.changes ?? proposal.args ?? request;
  const summary = typeof proposal.summary === "string"
    ? proposal.summary
    : t("chat.capabilityApproval.detail");
  const preview = changes === null || changes === undefined
    ? null
    : typeof changes === "string" ? changes : JSON.stringify(changes, null, 2);
  const proposalTarget = formatApprovalValue(proposal.target);
  const requestTarget = [request?.storagePoolId, request?.sourcePath, request?.targetPath]
    .filter((value): value is string => typeof value === "string" && value.length > 0)
    .join(" -> ");
  const target = proposalTarget ?? requestTarget;
  const secrets = capabilitySecretRequirements(approval);
  const title = typeof proposal.title === "string" ? proposal.title : approval.run.capabilityId;
  const inputOnly = approval.interaction === "input_required";
  return (
    <article className="ui-card ui-card-frame approval-card" aria-label={t(inputOnly ? "chat.capabilityApproval.inputTitle" : "chat.pendingApprovals")}>
      <div className="approval-card-icon" aria-hidden="true" data-kind="capability">
        <Settings size={18} />
      </div>
      <div className="approval-card-body">
        <div className="approval-card-head">
          <div>
            <span className="approval-card-kicker">{t(inputOnly ? "chat.capabilityApproval.inputTitle" : "chat.capabilityApproval.kicker")}</span>
            <strong>{title}</strong>
          </div>
          <span className="risk-pill" data-risk={approval.risk}>
            {t("chat.risk", { risk: t(`chat.risks.${approval.risk}`) })}
          </span>
        </div>
        <p>{summary}</p>
        {preview ? (
          <section className="approval-card-preview">
            <span>{t("chat.capabilityApproval.preview")}</span>
            <pre>{preview}</pre>
          </section>
        ) : null}
        <dl className="approval-card-details">
          <div>
            <dt>{t("chat.capabilityApproval.client")}</dt>
            <dd>{approval.client ? `${approval.client.name} (${approval.client.kind})` : approval.run.subjectKind}</dd>
          </div>
          <div>
            <dt>{t("chat.capabilityApproval.revision")}</dt>
            <dd>{formatApprovalValue(proposal.revision) ?? String(approval.revision)}</dd>
          </div>
          {target ? (
            <div>
              <dt>{t("chat.capabilityApproval.target")}</dt>
              <dd data-tooltip={target}>{target}</dd>
            </div>
          ) : null}
          <div>
            <dt>{t("chat.capabilityApproval.expires")}</dt>
            <dd>{formatTime(approval.expiresAt, locale)}</dd>
          </div>
          {secrets.length ? (
            <div>
              <dt>{t("chat.capabilityApproval.secrets")}</dt>
              <dd>{secrets.map((secret) => secret.label).join(", ")}</dd>
            </div>
          ) : null}
        </dl>
      </div>
      <div className="approval-actions">
        <UiButton variant="ghost"
          type="button"
          className="approval-approve"
          onClick={() => {
            if (secrets.length > 0 || approval.requiresConfirmation) {
              onOpenDialog(approval);
            } else {
              onApproveCapability(approval, { confirmed: false });
            }
          }}
          data-tooltip={t(inputOnly ? "chat.capabilityApproval.provideInput" : "common.actions.approve")}
        >
          <Check aria-hidden="true" size={15} />
          <span>{t(inputOnly ? "chat.capabilityApproval.provideInput" : "common.actions.approve")}</span>
        </UiButton>
        <UiButton variant="ghost"
          type="button"
          className="approval-reject"
          onClick={() => onRejectCapability(approval)}
          data-tooltip={t(inputOnly ? "common.actions.cancel" : "common.actions.reject")}
        >
          <X aria-hidden="true" size={15} />
          <span>{t(inputOnly ? "common.actions.cancel" : "common.actions.reject")}</span>
        </UiButton>
      </div>
    </article>
  );
}

export function ApprovalDialog({ approval, onClose, onApproveCapability }: Pick<ChatApprovalProps, "onApproveCapability"> & {
  approval: CapabilityApproval;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const dialogRef = useModalDialog<HTMLFormElement>(onClose);
  const inputOnly = approval.interaction === "input_required";
  const secrets = capabilitySecretRequirements(approval);

  return (
    <ModalPortal
      className="approval-dialog-backdrop"
      onRequestClose={onClose}
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <form
        className="approval-secret-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="approval-secret-title"
        ref={dialogRef}
        tabIndex={-1}
        onSubmit={(event) => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          const secretInput = Object.fromEntries(secrets.map(({ name }) => [name, String(fields.get(name) ?? "")]));
          event.currentTarget.reset();
          onClose();
          onApproveCapability(approval, {
            confirmed: approval.requiresConfirmation,
            ...(Object.keys(secretInput).length ? { secretInput } : {})
          });
        }}
      >
        <DialogHeader
          title={t(inputOnly ? "chat.capabilityApproval.inputTitle" : "chat.capabilityApproval.localConfirmation")}
          eyebrow={t(inputOnly ? "chat.capabilityApproval.provideInput" : "chat.capabilityApproval.kicker")}
          headingId="approval-secret-title"
        />
        <p>{typeof approval.proposal.summary === "string" ? approval.proposal.summary : t("chat.capabilityApproval.detail")}</p>
        {secrets.map((requirement) => (
          <label key={requirement.name} className="approval-secret-field">
            <span>{requirement.label}</span>
            <Input
              type="password"
              name={requirement.name}
              required
              minLength={requirement.minLength ?? 1}
              maxLength={requirement.maxLength ?? 4096}
              autoComplete="new-password"
            />
            {requirement.description ? <small>{requirement.description}</small> : null}
          </label>
        ))}
        {approval.requiresConfirmation && !inputOnly ? (
          <label className="approval-strong-confirmation">
            <Checkbox required />
            <span>{t("chat.capabilityApproval.confirm")}</span>
          </label>
        ) : null}
        <DialogActions>
          <UiButton variant="secondary" type="button" className="secondary-button" onClick={onClose}>
            {t("common.actions.cancel")}
          </UiButton>
          <UiButton variant={!inputOnly && (approval.risk === "high" || approval.risk === "critical") ? "danger" : "primary"} type="submit">
            <Check aria-hidden="true" size={15} />
            <span>{t(inputOnly ? "chat.capabilityApproval.submitInput" : "common.actions.approve")}</span>
          </UiButton>
        </DialogActions>
      </form>
    </ModalPortal>
  );
}

function capabilitySecretRequirements(approval: CapabilityApproval): CapabilitySecretRequirement[] {
  const value = approval.proposal.requiredSecrets;
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!isRecord(item) || typeof item.name !== "string" || typeof item.label !== "string") return [];
    return [{
      name: item.name,
      label: item.label,
      ...(typeof item.description === "string" ? { description: item.description } : {}),
      ...(typeof item.minLength === "number" ? { minLength: item.minLength } : {}),
      ...(typeof item.maxLength === "number" ? { maxLength: item.maxLength } : {})
    }];
  });
}

function formatApprovalValue(value: unknown): string | null {
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return String(value);
  if (value && typeof value === "object") return JSON.stringify(value);
  return null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
