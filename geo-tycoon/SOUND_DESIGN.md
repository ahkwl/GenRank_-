# Sound Design — GEO 에이전시 타이쿤 (아날로그 오피스 폴리)

## Direction Derived from Visual Identity
- **Theme Family**: `euljiro-paper-desk` + `vermilion-stamp-tactile`
- **Base Waveforms**: Low-passed **Noise bursts** (paper rustle, stamp impact, calendar tear) + **Warm Triangle / Sine** acoustic resonances (wooden desk thud, brass service bell, vintage landline phone double-ring).
- **Implementation**: Built-in Godot procedural synthesis via `audio_controller.gd` + `audio_synth.gd` (zero external files, headless no-op safe).

## Event-to-Timbre Mapping
| Event | Trigger | Timbre |
|---|---|---|
| Typewriter Click (`play_ui_select`) | Flipping proposal tabs / selecting client | Crisp 28ms mechanical key click (short noise + high triangle ping) |
| Rubber Stamp Slam (`play_stamp`) | Approving a campaign proposal | Heavy woody low-frequency thud (`115Hz -> 55Hz`) + crisp ink-pad snap; pitches slightly brighter with climb streak |
| Paper Memo Snap (`play_packet_hit`) | Memo slip pinned to corkboard | Soft thumbtack pop (`640Hz -> 920Hz`, 40ms) |
| Calendar Tear (`play_week_scan`) | Advancing week / tearing off calendar page | Swept filtered paper rip noise + typewriter carriage chime |
| Brass Bell (`play_rank_up`) | Client climbs leaderboard | Warm harmonic desk bell (`880Hz + 1320Hz`, long resonant decay) |
| Red Phone Ring (`play_phone_ring`) | Emergency budget pitch call | Classic dual-tone Korean office ring (`440Hz + 480Hz` trilled) |
| Urgent Fax / Rival Alert (`play_rival_shock`) | Rival surge or trust loss | Harsh low buzzer + paper-jam rattle |
| Ending (`play_ending`) | S/A/B success vs Contract terminated | Success: warm brass chord fanfare; Defeat: heavy dull stamp thud + minor drop |
