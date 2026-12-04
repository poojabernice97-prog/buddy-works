import type { PersonRef, SampleBlocker, SampleRisk } from "@/lib/analytics/sample-data";

export type DraftKind = "email" | "slack" | "meeting";

export type ActionKey =
  | "draft_email"
  | "draft_slack"
  | "draft_escalation_email"
  | "draft_slack_nudge"
  | "request_decision"
  | "schedule_sync"
  | "send_to_hercules";

export type RaidLineItem = {
  id: string;
  kind: "risk" | "blocker";
  statement: string;
  projectName: string;
  severity: "High" | "Med" | "Low";
  owner: PersonRef;
  ageDays: number;
  neededByDate: string;
  recommendedActionKeyFromData?: string;
};

export type EmailDraft = {
  kind: "email";
  to: string;
  subject: string;
  body: string;
};

export type SlackDraft = {
  kind: "slack";
  recipient: string;
  body: string;
};

export type MeetingDraft = {
  kind: "meeting";
  title: string;
  attendees: string;
  agenda: string;
};

export type MessageDraft = EmailDraft | SlackDraft | MeetingDraft;

const ACTION_LABELS: Record<ActionKey, string> = {
  draft_email: "Draft email",
  draft_slack: "Draft Slack message",
  draft_escalation_email: "Draft escalation email",
  draft_slack_nudge: "Draft Slack nudge",
  request_decision: "Request decision",
  schedule_sync: "Schedule sync",
  send_to_hercules: "Send to Hercules",
};

export function actionLabel(key: ActionKey): string {
  return ACTION_LABELS[key];
}

export function pickRecommendedAction(item: RaidLineItem): ActionKey {
  if (item.kind === "blocker" && item.severity === "High" && item.ageDays >= 14) {
    return "draft_escalation_email";
  }
  if (item.kind === "risk" && item.severity === "Low") {
    return "draft_slack_nudge";
  }
  if (item.recommendedActionKeyFromData) {
    const key = item.recommendedActionKeyFromData as ActionKey;
    if (key in ACTION_LABELS) return key;
  }
  if (item.severity === "High" && item.kind === "blocker") {
    return item.ageDays >= 10 ? "draft_escalation_email" : "request_decision";
  }
  if (item.severity === "High") return "request_decision";
  if (item.ageDays >= 7) return "schedule_sync";
  return "draft_slack_nudge";
}

export function availableActionsForItem(
  item: RaidLineItem,
  primary: ActionKey,
): ActionKey[] {
  const pool: ActionKey[] = [
    "draft_escalation_email",
    "draft_slack_nudge",
    "request_decision",
    "schedule_sync",
    "send_to_hercules",
    "draft_email",
    "draft_slack",
  ];
  const ordered = [
    primary,
    ...pool.filter((k) => k !== primary && k !== "send_to_hercules"),
    ...(primary !== "send_to_hercules" ? (["send_to_hercules"] as ActionKey[]) : []),
  ];
  return [...new Set(ordered)].slice(0, 4);
}

export function buildDraftForAction(
  action: ActionKey,
  ctx: {
    projectName: string;
    owner: PersonRef;
    statement: string;
    neededByDate: string;
    stakeholder?: PersonRef;
    atRiskImpact?: string;
  },
): MessageDraft {
  const stakeholder = ctx.stakeholder ?? {
    name: "N. Okonkwo",
    email: "n.okonkwo@example.com",
    slackHandle: "@nina.ok",
  };

  switch (action) {
    case "draft_email":
    case "draft_escalation_email":
    case "request_decision":
      return buildEmailDraft(action, ctx, stakeholder);
    case "draft_slack":
    case "draft_slack_nudge":
      return buildSlackDraft(action, ctx);
    case "schedule_sync":
      return buildMeetingDraft(ctx, stakeholder);
    case "send_to_hercules":
      return buildSlackDraft("draft_slack_nudge", {
        ...ctx,
        statement: `[RAID triage] ${ctx.statement}`,
      });
    default:
      return buildEmailDraft("draft_email", ctx, stakeholder);
  }
}

function buildEmailDraft(
  action: ActionKey,
  ctx: {
    projectName: string;
    owner: PersonRef;
    statement: string;
    neededByDate: string;
    atRiskImpact?: string;
  },
  stakeholder: PersonRef,
): EmailDraft {
  const to =
    action === "draft_escalation_email" || action === "request_decision"
      ? stakeholder.email
      : ctx.owner.email;
  const subject =
    action === "request_decision"
      ? `Decision needed: ${ctx.projectName} by ${ctx.neededByDate}`
      : action === "draft_escalation_email"
        ? `Escalation: ${ctx.projectName} — action needed by ${ctx.neededByDate}`
        : `Follow-up: ${ctx.projectName}`;

  const impactLine = ctx.atRiskImpact
    ? `\n\nImpact: ${ctx.atRiskImpact}`
    : "\n\nImpact: schedule and stakeholder confidence at risk if we slip past the needed-by date.";

  const ask =
    action === "request_decision"
      ? "Can you confirm the decision or delegate an owner by the needed-by date below?"
      : "Could you help unblock or align on the specific ask below this week?";

  const greetName =
    action === "draft_escalation_email" || action === "request_decision"
      ? stakeholder.name
      : ctx.owner.name;

  const body = `Hi ${greetName},

${ctx.statement}${impactLine}

Project: ${ctx.projectName}
Needed by: ${ctx.neededByDate}

${ask}

Thank you,
Buddy (draft — not sent automatically)`;

  return { kind: "email", to, subject, body };
}

function buildSlackDraft(
  action: ActionKey,
  ctx: {
    projectName: string;
    owner: PersonRef;
    statement: string;
    neededByDate: string;
  },
): SlackDraft {
  const recipient = ctx.owner.slackHandle;
  const prefix =
    action === "draft_slack_nudge"
      ? `Quick nudge on *${ctx.projectName}*`
      : `Heads up on *${ctx.projectName}*`;
  const body = `${prefix}: ${ctx.statement}

*Ask:* confirm status or next step by *${ctx.neededByDate}*.
cc ${recipient}`;

  return { kind: "slack", recipient, body };
}

function buildMeetingDraft(
  ctx: {
    projectName: string;
    owner: PersonRef;
    statement: string;
    neededByDate: string;
  },
  stakeholder: PersonRef,
): MeetingDraft {
  return {
    kind: "meeting",
    title: `Sync: ${ctx.projectName} unblock`,
    attendees: `${ctx.owner.email}, ${stakeholder.email}`,
    agenda: `Goal: resolve open item for ${ctx.projectName}

1. Context (2 min): ${ctx.statement}
2. Options / trade-offs (10 min)
3. Decision and owner (5 min)
4. Needed-by: ${ctx.neededByDate}`,
  };
}

export function encodeMailto(draft: EmailDraft): string {
  const params = new URLSearchParams();
  params.set("subject", draft.subject);
  params.set("body", draft.body);
  const qs = params.toString().replace(/\+/g, "%20");
  return `mailto:${encodeURIComponent(draft.to)}?${qs}`;
}

export function raidItemFromRisk(r: SampleRisk): RaidLineItem {
  return {
    id: r.id,
    kind: "risk",
    statement: r.statement,
    projectName: r.projectName,
    severity: r.severity,
    owner: r.owner,
    ageDays: r.ageDays,
    neededByDate: r.neededByDate,
    recommendedActionKeyFromData: r.recommendedActionKey,
  };
}

export function raidItemFromBlocker(b: SampleBlocker): RaidLineItem {
  return {
    id: b.id,
    kind: "blocker",
    statement: b.statement,
    projectName: b.projectName,
    severity: b.severity,
    owner: b.owner,
    ageDays: b.ageDays,
    neededByDate: b.neededByDate,
    recommendedActionKeyFromData: b.recommendedActionKey,
  };
}

export function atRiskEmailDraft(project: {
  name: string;
  owner: PersonRef;
  atRiskReason?: string;
  atRiskImpact?: string;
  milestoneDueDate: string;
}): EmailDraft {
  return buildEmailDraft(
    "draft_email",
    {
      projectName: project.name,
      owner: project.owner,
      statement: project.atRiskReason ?? "Project trending at risk.",
      neededByDate: project.milestoneDueDate,
      atRiskImpact: project.atRiskImpact,
    },
    {
      name: "N. Okonkwo",
      email: "n.okonkwo@example.com",
      slackHandle: "@nina.ok",
    },
  );
}

export function atRiskSlackDraft(project: {
  name: string;
  owner: PersonRef;
  atRiskReason?: string;
  milestoneDueDate: string;
}): SlackDraft {
  return buildSlackDraft("draft_slack", {
    projectName: project.name,
    owner: project.owner,
    statement: project.atRiskReason ?? "We need a plan to recover schedule.",
    neededByDate: project.milestoneDueDate,
  });
}