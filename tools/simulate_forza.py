"""Send fake Forza Horizon Data Out packets so the app can be tested without the game.

    python tools/simulate_forza.py                 # 60 Hz to 127.0.0.1:5300
    python tools/simulate_forza.py --port 5300 --rate 60 --seconds 30
    python tools/simulate_forza.py --drag          # drag runs: stop, launch, top speed, brake (for the Dragy screen)
"""

from __future__ import annotations

import argparse
import math
import socket
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from forza_infotainment.telemetry.packet import FORMATS  # noqa: E402


DRAG_CYCLE_S = 30.0
G = 9.80665  # m/s²


def drag_speed(t: float) -> float:
    """Speed (m/s) for --drag: 4 s stopped, 20 s launch towards ~80 m/s, 4 s braking, 2 s stopped.

    Each run is a little different (top speed and acceleration vary), so some runs set records and some don't.
    """
    run, x = divmod(t, DRAG_CYCLE_S)
    v_max = 85.0 + 4.0 * math.sin(run * 1.7)
    tau = 7.5 - 0.6 * math.cos(run * 2.3)
    if x < 4.0:
        return 0.0
    if x < 24.0:
        return v_max * (1 - math.exp(-(x - 4.0) / tau))
    v_end = v_max * (1 - math.exp(-20.0 / tau))
    return max(0.0, v_end * (1 - (x - 24.0) / 4.0))


def cruise_phase(t: float) -> float:
    """0..1 accelerate/brake cycle when not doing drag runs."""
    return (math.sin(t * 0.4) + 1) / 2


def car_speed(t: float, drag: bool) -> float:
    """Speed (m/s) at time t."""
    return drag_speed(t) if drag else 5 + cruise_phase(t) * 70


def build_packet(t: float, fmt_name: str = "fh_dash", drag: bool = False, car: int = 3001) -> bytes:
    fmt = FORMATS[fmt_name]
    speed = car_speed(t, drag)
    phase = min(1.0, speed / 85.0) if drag else cruise_phase(t)
    steer = math.sin(t * 1.3)
    max_rpm, idle = 8000.0, 900.0
    gear = 1 + min(5, int(phase * 6))
    rpm = idle + (max_rpm - idle) * ((phase * 6) % 1.0) * 0.85 + 400
    # Drive counter-clockwise around a 1.5 km circle (world X/Z plane).
    # Forza forward vector is (sin(yaw), cos(yaw)), so yaw = atan2(vx, vz) = -theta.
    radius, theta = 1500.0, t * 0.03
    pos_x, pos_z = 300 + radius * math.cos(theta), -200 + radius * math.sin(theta)
    yaw = -theta
    values: dict[str, float | int] = {name: 0 for name in fmt.names}
    values.update(
        isRaceOn=1,
        timestampMs=int(t * 1000) & 0xFFFFFFFF,
        engineMaxRpm=max_rpm,
        engineIdleRpm=idle,
        currentEngineRpm=rpm,
        # Car's local frame: X right, Z forward. Forwards it matches the speed; sideways it follows the steering (up to
        # 1.6 g, more than the gentle loop on the map would give), so the g-force meter also goes past its 2 g circle.
        accelerationX=0.0 if drag else 1.6 * G * steer,
        accelerationZ=(car_speed(t + 0.01, drag) - car_speed(t - 0.01, drag)) / 0.02,
        velocityZ=speed,
        yaw=yaw,
        positionX=pos_x,
        positionY=120.0,
        positionZ=pos_z,
        speed=speed,
        power=max(0.0, 300_000 * phase),
        torque=450 * phase,
        boost=12 * phase,
        fuel=1.0 - (t % 600) / 600,
        distanceTraveled=t * 40,
        currentLap=t % 90,
        currentRaceTime=t,
        lapNumber=int(t // 90),
        racePosition=1,
        accel=int(255 * phase),
        brake=int(255 * (1 - phase)) if phase < 0.15 else 0,
        gear=gear,
        steer=int(80 * steer),
        carOrdinal=car,
        carClass=5,  # S2, matching PI 850 in FH6
        carPerformanceIndex=850,
        drivetrainType=2,
        numCylinders=8,
    )
    for w in ("FrontLeft", "FrontRight", "RearLeft", "RearRight"):
        values[f"tireTemp{w}"] = 180 + 20 * phase
        values[f"wheelRotationSpeed{w}"] = speed / 0.33
    return fmt.struct.pack(*(values[n] for n in fmt.names))


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--host", default="127.0.0.1")
    ap.add_argument("--port", type=int, default=5300)
    ap.add_argument("--rate", type=float, default=60.0, help="packets per second")
    ap.add_argument("--seconds", type=float, default=0, help="stop after N seconds (0 = forever)")
    ap.add_argument("--format", default="fh_dash", choices=sorted(FORMATS))
    ap.add_argument("--drag", action="store_true", help="drag runs from a standstill instead of cruising")
    ap.add_argument(
        "--car", type=int, default=3001, help="car ordinal to send (e.g. 3823 convertible, 3629 track mode, 3827 drift mode)"
    )
    args = ap.parse_args()

    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    start = time.perf_counter()
    interval = 1.0 / args.rate
    sent = 0
    print(f"Sending {args.format} packets to {args.host}:{args.port} at {args.rate:g} Hz (Ctrl+C to stop)")
    try:
        while True:
            t = time.perf_counter() - start
            if args.seconds and t >= args.seconds:
                break
            sock.sendto(build_packet(t, args.format, args.drag, args.car), (args.host, args.port))
            sent += 1
            time.sleep(max(0.0, start + sent * interval - time.perf_counter()))
    except KeyboardInterrupt:
        pass
    print(f"Sent {sent} packets")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
