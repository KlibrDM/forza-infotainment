import { RotateCcw } from "lucide-react";
import { useMemo } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { KEYBIND_ACTIONS, KEYBIND_INFO, type KeybindAction } from "@/config/keybinds";
import { SettingRow } from "@/features/settings/components/SettingRow";
import { conflictingActions } from "@/lib/keybinds";
import { useKeybindsStore } from "@/stores/keybindsStore";

export function KeybindSettings() {
  const binds = useKeybindsStore((s) => s.binds);
  const reset = useKeybindsStore((s) => s.reset);
  const conflicts = useMemo(() => conflictingActions(binds), [binds]);

  return (
    <div className="space-y-2">
      <p className="px-1 pb-1 text-sm text-muted-foreground">
        Keys the PC presses in the game. Match them to the game's own controls. Letters and digits only.
      </p>
      {KEYBIND_ACTIONS.map((action) => (
        <SettingRow
          key={action}
          title={KEYBIND_INFO[action].title}
          description={conflicts.has(action) ? "Same key as another action" : KEYBIND_INFO[action].description}
        >
          <KeyInput action={action} value={binds[action]} invalid={conflicts.has(action)} />
        </SettingRow>
      ))}
      <div className="flex justify-end pt-2">
        <Button variant="outline" size="lg" className="h-11" onClick={reset}>
          <RotateCcw /> Reset to defaults
        </Button>
      </div>
    </div>
  );
}

function KeyInput({ action, value, invalid }: { action: KeybindAction; value: string; invalid: boolean }) {
  const setBind = useKeybindsStore((s) => s.setBind);

  return (
    <Input
      aria-label={`${KEYBIND_INFO[action].title} key`}
      aria-invalid={invalid || undefined}
      value={value.toUpperCase()}
      // Typing replaces the key: take the newest character; anything the host can't press is ignored.
      onChange={(e) => setBind(action, e.target.value.slice(-1))}
      onFocus={(e) => e.target.select()}
      autoComplete="off"
      autoCapitalize="characters"
      spellCheck={false}
      enterKeyHint="done"
      className="size-11 text-center font-mono text-lg font-semibold uppercase md:text-lg"
    />
  );
}
