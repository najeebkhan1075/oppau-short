# Oppau Explosion - soundtrack cue sheet

All sound is original: synthesized in numpy/scipy by `sfx_gen.py` / `instruments.py`, placed by `sfx.py` / `music.py`, mixed by `lean_mix.py` + ffmpeg limiter.
Voice = `voice/voice.wav` (avocado_v2:vdc_3756, speed 135), gain only. Music +3 dB standard section targets, SFX events -6 dB.

## Master loudness (ffmpeg ebur128)
- Integrated **-14.0 LUFS**, true peak **-1.3 dBTP** (target -14 / -1.2), 64.195 s, 48 kHz stereo 24-bit `mix.wav`.
- Music DEAD STOP at the first explosion (39.14 s), silent through crater/Munich/561 dead, returns for the mourners (52.35 s). Respectful.

## Music map (original march, Bb major, 120 bpm)

| time s | frame | music |
|---|---|---|
| 0.00 | 0 | hook: theme A1-A2 tutti, 7 whistlers, tuba/after-beats/snare; snare fill under 'set like plaster.' |
| 3.45 | 104 | setting: theme A1-A2 light (glock + fife, tuba on 1/3, horns on 2/4, light snare) |
| 7.45 | 224 | full band: theme A3-A4 (cymbal) under one silo, 4,500 tonnes |
| 11.45 | 344 | action march: moisture, pickaxes, dynamite charges, twenty thousand firings, tests (theme repeats) |
| 23.50 | 705 | soft pad: luckily only part / unluckily not uniform, nitrate-rich pocket, vibes |
| 33.00 | 990 | analogy: music-box theme A1 over the damp sugar jar |
| 36.75 | 1102 | dawn routine: soft march returns, 6 whistlers, theme A1-A2 before 07:32 |
| 38.20 | 1146 | dawn tension: snare roll crescendo into the dead stop at the first explosion |
| 39.14 | 1174 | DEAD STOP at the first explosion - music silent through crater, Munich and the 561 dead, respectful |
| 39.14 | 1174 | DEAD STOP held through the aftermath until the mourners |
| 52.35 | 1570 | warm pad returns for seventy thousand mourners; BASF stopped that fertilizer |
| 58.35 | 1750 | callback: rebuilt Oppau and memorial, relaxed swung version, vibes, walking pizzicato bass, brushes |
| 63.85 | 1916 | final Bb chord on routine is not safety, rings out to the end |

## SFX events

| # | time s | frame | cue | what | naive LU | applied LU | pan |
|---|---|---|---|---|---|---|---|
| 1 | 0.000 | 0.0 | amb_farm (bed) | plant air: breeze, distant machinery, birds (hook to explosion) | -29 | -29.0 | +0.00 |
| 2 | 0.515 | 15.5 | bell_knock | dynamite charge tap on the plaster pile (hook) | -8 | -14.0 | +0.00 |
| 3 | 1.118 | 33.5 | empty_pop | small charge loosens the pile: soft pop | -5 | -11.0 | +0.00 |
| 4 | 3.318 | 99.5 | family_murmur | plant-yard murmur and birds, Oppau 1921 | -10 | -16.0 | +0.00 |
| 5 | 11.972 | 359.2 | doors_smash | moisture drips onto the pile (no voices) | -5 | -11.0 | +0.00 |
| 6 | 15.399 | 462.0 | warning_clank | pickaxes on plaster: clank + rattle | -7 | -13.0 | +0.00 |
| 7 | 18.549 | 556.5 | exploded_hit | dynamite charges placed: soft thud + clink | -6 | -12.0 | +0.00 |
| 8 | 21.870 | 656.1 | release_clank | lab glassware: chain tap + brass clink, tests said safe | -10 | -16.0 | +0.00 |
| 9 | 32.984 | 989.5 | squeeze_creak | sugar jar creak, set hard | -9 | -15.0 | +0.00 |
| 10 | 35.534 | 1066.0 | hands_strain | stored chemical energy: soft whoosh + creak | -10 | -16.0 | +0.00 |
| 11 | 36.878 | 1106.3 | cat_bell | clock-tower bell at seven thirty-two (gentle, far) | -16 | -22.0 | +0.20 |
| 12 | 39.140 | 1174.2 | amb_blast (bed) | blast rumble and settling debris bed (respectful, no voices) | -18 | -18.0 | +0.00 |
| 13 | 39.140 | 1174.2 | impact_boom | first explosion: deep boom, then quiet | -12 | -18.0 | +0.00 |
| 14 | 39.640 | 1189.2 | house_wreck | second explosion: strain whoosh + deep thud | -5 | -11.0 | +0.00 |
| 15 | 44.765 | 1343.0 | fall_whistle | blast wave travels toward Munich: long whoosh | -6 | -12.0 | +0.00 |
| 16 | 52.316 | 1569.5 | amb_farm2 (bed) | quiet memorial air returns (mourners, rebuilt town, memorial) | -30 | -30.0 | +0.00 |
| 17 | 52.316 | 1569.5 | chickens_gone | mourners gathered: quiet murmur, candles and flowers | -13 | -19.0 | +0.00 |
| 18 | 54.761 | 1642.8 | survived_clank | plant gate closes: quiet brass clanks | -11 | -17.0 | +0.00 |
| 19 | 58.242 | 1747.3 | empty_swell | rebuilt town swell, memorial flowers | -10 | -16.0 | +0.00 |
| 20 | 60.550 | 1816.5 | crater_steps | quiet steps on the memorial path | -16 | -22.0 | +0.00 |
| 21 | 61.350 | 1840.5 | theatre_step | quiet memorial-path step 2/3 | -16 | -22.0 | +0.20 |
| 22 | 62.150 | 1864.5 | theatre_step | quiet memorial-path step 3/3 | -16 | -22.0 | +0.00 |
| 23 | 63.295 | 1898.8 | final_chime | soft triangle chime on the final chord | -12 | -18.0 | +0.30 |
