import { useState } from "react";
import Icon from "@/components/common/Icon";
import {
  CURRENT_PRICE_LABEL,
  HISTORIC_LOW_LABEL,
  PRICE_HEADING,
  PRICE_LINK_LABEL,
  PRICE_LOADING,
  PRICE_NONE,
  REGULAR_PRICE_LABEL,
  RELEASE_PRICE_LABEL,
} from "@/constants/info-copy";
import { useGamePrices } from "@/hooks/info/use-game-prices";
import { formatPrice } from "@/lib/info/format-price";
import { messageOf } from "@/lib/ipc/command-error";
import { openPricePage } from "@/lib/ipc/info";
import type { PriceSectionProps } from "@/types/info/components";
import InfoRow from "./InfoRow";

/** "Price" in the detail pane: current, regular, historic low and release price, and a link out. */
export default function PriceSection({ game }: PriceSectionProps) {
  const state = useGamePrices([game.id]);
  const [linkError, setLinkError] = useState("");
  const price = state.status === "ready" ? (state.value[0]?.price ?? null) : null;
  const rows = price
    ? [
        { label: CURRENT_PRICE_LABEL, amount: price.current },
        { label: REGULAR_PRICE_LABEL, amount: price.regular },
        { label: HISTORIC_LOW_LABEL, amount: price.historicLow },
        { label: RELEASE_PRICE_LABEL, amount: price.releasePrice },
      ]
    : [];
  return (
    <section className="info-section" aria-label={PRICE_HEADING}>
      <h3 className="pane-heading">{PRICE_HEADING}</h3>
      {state.status === "loading" && <p className="pane-reason">{PRICE_LOADING}</p>}
      {state.status === "failed" && (
        <p role="alert" className="alert-text">
          {state.message}
        </p>
      )}
      {state.status === "ready" && price === null && <p className="pane-reason">{PRICE_NONE}</p>}
      {price && (
        <dl className="info-list">
          {rows.map(({ label, amount }) =>
            amount === null ? null : (
              <InfoRow key={label} label={label}>
                {formatPrice(amount, price.currency)}
              </InfoRow>
            ),
          )}
        </dl>
      )}
      {price?.url && (
        <button
          type="button"
          className="button"
          onClick={() => {
            setLinkError("");
            openPricePage(game.id).catch((error: unknown) => setLinkError(messageOf(error)));
          }}
        >
          <Icon name="external-link" />
          {PRICE_LINK_LABEL}
        </button>
      )}
      <p role="alert" className="alert-text">
        {linkError}
      </p>
    </section>
  );
}
