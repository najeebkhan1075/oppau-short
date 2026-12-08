# Oppau Explosion picture/sound timeline. DUR is the measured voice.wav
# duration; every beat is anchored to words.json / sentences.json.
import json
import os
import wave

FPS = 30
_HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(_HERE)
VOICE = os.path.join(ROOT, "voice", "voice.wav")


def _voice_dur():
    with wave.open(VOICE, "rb") as w:
        return w.getnframes() / w.getframerate()


DUR = _voice_dur()                       # 64.195 s (measured)
TOTAL = int(round(DUR * FPS))
fr = lambda f: f / FPS

WORDS = json.load(open(os.path.join(ROOT, "voice", "words.json"), encoding="utf-8"))


def word_start(word, occurrence=0):
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["start"])


def word_end(word, occurrence=0):
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["end"])


# sentence starts (exact, from sentences.json) -- the reliable anchors
SENT = {0: 0.0, 1: 3.318, 2: 8.0, 3: 11.972, 4: 15.399, 5: 19.426, 6: 21.87, 7: 25.106, 8: 27.113, 9: 29.203, 10: 32.984, 11: 36.711, 12: 40.902, 13: 44.765, 14: 47.073, 15: 49.272, 16: 52.316, 17: 54.761, 18: 58.242, 19: 60.55}

# ---- anchors from the narration (words.json / sentences.json) ----
# Legacy names kept so music.py / sfx.py / mix.py need no structural changes.
HOOK_END = SENT[1]                       # setting: Oppau plant 1921
SETTING_END = SENT[2]                    # one silo held 4,500 tonnes
HOOP = SENT[4]
SLIP = SENT[4]                           # pickaxes were slow
BURST = SENT[6]                          # tests suggested safe
BURST_SENT = SENT[8]                     # Unluckily
BLAST = 18.549                           # dynamite charges (word)
WALL = 39.64                             # second explosion
GALLONS = SENT[3]                        # nitrate absorbed moisture
WAVE = SENT[13]                          # heard in Munich
TEA = 36.878                             # seven thirty-two (clock)
WAKE = SENT[16]                          # seventy thousand mourners
SNAP = 39.14                             # first explosion word
DIED2 = SENT[17]
LUCKILY = SENT[7]
UNLUCKY = SENT[8]
VAT = SENT[10]                           # damp sugar jar analogy
HOOPS = SENT[10]
STRAIN = 35.534                          # stored chemical energy
BALLOON = SENT[18]                       # Oppau rebuilt; memorial
POP = 1.118                              # loosen (small charge, hook)
AFTER = SENT[17]                         # BASF stopped that fertilizer
CENTURY = SENT[18]
THEATRE = SENT[19]                       # twenty thousand safe firings / memorial path
STILL = SENT[19]
END = DUR

# music dropout: DEAD STOP at the first explosion, silent through the
# crater, Munich, the destroyed town and the plainly stated 561 dead,
# returning softly for the mourners. Respectful.
QUAKE = SNAP
DROPOUT_START = QUAKE
RETURN = SENT[16]                        # seventy thousand mourners
CRASH = SNAP
BOWL_ANALOGY = SENT[10]
LAKE = SENT[19]

SECTIONS = [
    ("hook", 0.0, HOOK_END),
    ("setting", HOOK_END, SETTING_END),
    ("action", SETTING_END, BOWL_ANALOGY),
    ("bowl", BOWL_ANALOGY, QUAKE),
    ("dropout", QUAKE, RETURN),
    ("return", RETURN, SENT[18]),
    ("consequence", SENT[18], LAKE),
    ("callback", LAKE, DUR),
]


def words(path):
    return json.load(open(path, encoding="utf-8"))
