import { useState } from "react";
import Icon from "@/components/common/Icon";
import {
  HIDE_DETAILS_LABEL,
  RUN_CHECK_HEADING,
  RUN_CHECK_LOADING,
  RUN_CHECK_NEEDS_INFO,
  RUN_CHECK_NOTE,
  SHOW_DETAILS_LABEL,
} from "@/constants/run-check-copy";
import { useRunCheck } from "@/hooks/library/use-run-check";
import type { RunCheckSectionProps } from "@/types/library/run-check";
import TierParts from "./TierParts";
import VerdictChip from "./VerdictChip";
import YourPc from "./YourPc";

/** "Will it run?" in the detail pane: a verdict, the reasons behind it, and this PC's parts. */
export default function RunCheckSection({ game }: RunCheckSectionProps) {
  const state = useRunCheck(game.id);
  const [open, setOpen] = useState(false);
  return (
    <section className="run-check" aria-label={RUN_CHECK_HEADING}>
      <h3 className="pane-heading">{RUN_CHECK_HEADING}</h3>
      {state.status === "loading" && <p className="pane-reason">{RUN_CHECK_LOADING}</p>}
      {state.status === "failed" && (
        <p role="alert" className="alert-text">
          {state.message}
        </p>
      )}
      {state.status === "needsInfo" && <p className="pane-reason">{RUN_CHECK_NEEDS_INFO}</p>}
      {state.status === "ready" && (
        <>
          <VerdictChip overall={state.overall} />
          <p className="pane-reason">{RUN_CHECK_NOTE}</p>
          <button
            type="button"
            className="button run-check-toggle"
            aria-expanded={open}
            aria-controls={`run-check-${game.id}`}
            onClick={() => setOpen(!open)}
          >
            <Icon name={open ? "chevron-up" : "chevron-down"} />
            {open ? HIDE_DETAILS_LABEL : SHOW_DETAILS_LABEL}
          </button>
          <div id={`run-check-${game.id}`} hidden={!open} className="run-check-details">
            {state.tiers.map((tier) => (
              <TierParts key={tier.tier} tier={tier} />
            ))}
            <YourPc hardware={state.hardware} />
          </div>
        </>
      )}
    </section>
  );
}
