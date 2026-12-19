import { useState } from "react";
import Icon from "@/components/common/Icon";
import { INSTALL_LABEL, UNINSTALL_LABEL } from "@/constants/library-copy";
import type { InstallButtonProps } from "@/types/library/game-actions";

export default function InstallButton({ game, onInstall, onUninstall }: InstallButtonProps) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const installed = game.installDir !== null;
  return (
    <div className="pane-field">
      <button
        type="button"
        className="button"
        disabled={pending}
        onClick={async () => {
          if (installed) {
            onUninstall(game);
            return;
          }
          setPending(true);
          setError((await onInstall(game.id)) ?? "");
          setPending(false);
        }}
      >
        <Icon name={installed ? "trash" : "download"} />
        {installed ? UNINSTALL_LABEL : INSTALL_LABEL}
      </button>
      <p role="alert" className="alert-text">
        {error}
      </p>
    </div>
  );
}
