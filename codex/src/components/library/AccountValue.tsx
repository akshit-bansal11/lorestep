import { ACCOUNT_VALUE_HEADING, ACCOUNT_VALUE_NONE, accountValueNote } from "@/constants/info-copy";
import { useGamePrices } from "@/hooks/info/use-game-prices";
import { accountValue } from "@/lib/info/account-value";
import { formatPrice } from "@/lib/info/format-price";
import type { AccountValueProps } from "@/types/info/components";

/** The estimated value of the library: the current prices of the games Lorestep has priced. */
export default function AccountValue({ games }: AccountValueProps) {
  const state = useGamePrices(games.map((game) => game.id));
  if (state.status !== "ready") return null;
  const value = accountValue(state.value);
  return (
    <section className="account-value" aria-label={ACCOUNT_VALUE_HEADING}>
      <span className="account-value-heading">{ACCOUNT_VALUE_HEADING}</span>
      {value === null ? (
        <span className="account-value-note">{ACCOUNT_VALUE_NONE}</span>
      ) : (
        <>
          <span className="account-value-total">{formatPrice(value.total, value.currency)}</span>
          <span className="account-value-note">{accountValueNote(value.priced, games.length)}</span>
        </>
      )}
    </section>
  );
}
