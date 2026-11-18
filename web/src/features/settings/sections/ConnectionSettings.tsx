import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { resolveWsUrl } from "@/config/env";
import { SettingRow } from "@/features/settings/components/SettingRow";
import { LINK_LABEL, useTelemetryLink } from "@/features/telemetry/useTelemetryLink";
import { useServerStatusQuery } from "@/hooks/queries";
import { useSettingsStore } from "@/stores/settingsStore";
import { useTelemetryStore } from "@/stores/telemetryStore";

export function ConnectionSettings() {
  const override = useSettingsStore((s) => s.wsUrlOverride);
  const set = useSettingsStore((s) => s.set);
  const [draft, setDraft] = useState(override);
  const link = useTelemetryLink();
  const packetFormat = useTelemetryStore((s) => s.packet?.format);
  const { data: status, isError } = useServerStatusQuery();

  return (
    <div className="space-y-2">
      <SettingRow title="Data link" description={`WebSocket: ${resolveWsUrl(override)}`}>
        <span className="text-sm font-medium">{LINK_LABEL[link]}</span>
      </SettingRow>

      <div className="space-y-2 rounded-xl bg-muted/40 px-4 py-3">
        <p className="text-sm font-medium">WebSocket URL override</p>
        <p className="text-xs text-muted-foreground">
          Leave empty to use this page's host (recommended). Example: ws://192.168.1.20:8080/ws
        </p>
        <div className="flex gap-2">
          <Input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={resolveWsUrl()}
            spellCheck={false}
            className="font-mono text-xs"
          />
          <Button onClick={() => set("wsUrlOverride", draft.trim())} disabled={draft.trim() === override}>
            Apply
          </Button>
          {override && (
            <Button variant="outline" onClick={() => (setDraft(""), set("wsUrlOverride", ""))}>
              Reset
            </Button>
          )}
        </div>
      </div>

      <SettingRow title="UDP listener" description={status ? `Port ${status.udp.port}` : undefined}>
        <span className="text-sm">
          {isError ? "Unknown" : status ? (status.udp.running ? "Running" : "Stopped") : "…"}
          {packetFormat ? ` · ${packetFormat}` : ""}
        </span>
      </SettingRow>
      <SettingRow title="Open on another device" description="Same Wi-Fi / LAN as the host PC">
        <div className="flex flex-col items-end font-mono text-xs">
          {status?.server.lanUrls.length ? status.server.lanUrls.map((u) => <span key={u}>{u}</span>) : <span>-</span>}
        </div>
      </SettingRow>
    </div>
  );
}
