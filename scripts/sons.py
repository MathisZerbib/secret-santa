"""Assemble public/sons/paquet-1.mp3 à partir d'enregistrements libres (CC0, freesound.org).

python3 scripts/sons.py <dossier avec les fichiers <numéro>.mp3 de freesound>
Demande numpy et ffmpeg. Affiche la table CLIPS à recopier dans src/lib/secret-santa/sounds.ts.
Après un changement, renommer le fichier (paquet-2.mp3) : les téléphones gardent l'ancien en mémoire.
"""
import subprocess, sys
import numpy as np

RATE = 44100
src = sys.argv[1]
OUT = "public/sons/paquet-1.mp3"


def load(sound, start, seconds):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", f"{src}/{sound}.mp3", "-f", "f32le", "-ac", "2", "-ar", str(RATE), "-"], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).reshape(-1, 2)
    return x[int(start * RATE):int((start + seconds) * RATE)].astype(np.float64)


def fade(x, a=0.004, b=0.05):
    x = x.copy()
    n, m = max(1, int(a * RATE)), max(1, int(b * RATE))
    x[:n] *= np.linspace(0, 1, n)[:, None]
    x[-m:] *= np.linspace(1, 0, m)[:, None] ** 2
    return x


def peak(x, v=0.8):
    return x * v / np.abs(x).max()


def highpass(x, f):
    """Enlève le grondement de la prise de son."""
    s = np.fft.rfft(x, axis=0)
    w = np.fft.rfftfreq(len(x), 1 / RATE)
    return np.fft.irfft(s * (w**4 / (w**4 + f**4))[:, None], len(x), axis=0)


def even(x, win=0.12):
    """Égalise le volume d'un son tenu, pour que sa boucle ne pompe pas."""
    n = int(win * RATE)
    p = np.convolve(np.pad((x**2).mean(axis=1), n, mode="reflect"), np.hanning(2 * n) / n, "same")[n:-n]
    return x / np.sqrt(p + 1e-9)[:, None]


def loop(x, cross, guard=0.1):
    """Boucle sans couture : la fin se fond dans le début, puis on déborde de chaque côté."""
    n, g = int(cross * RATE), int(guard * RATE)
    k = np.linspace(0, np.pi / 2, n)[:, None]
    body = x[n:].copy()
    body[-n:] = body[-n:] * np.cos(k) + x[:n] * np.sin(k)
    return np.vstack([body[-g:], body, body[:g]])


def mix(*parts):
    out = np.zeros((max(int(at * RATE) + len(x) for x, at, _ in parts), 2))
    for x, at, v in parts:
        i = int(at * RATE)
        out[i:i + len(x)] += x * v
    return out


clips = {
    # Un vrai ruban qu'on tire, tenu (petersrin).
    "satin": peak(loop(even(highpass(load(318773, 3.95, 1.4), 250)), 0.3)),
    # Le même ruban, d'un coup sec, avec un souffle de tissu (JonasTisell).
    "zip": peak(mix((peak(fade(highpass(load(318773, 2.38, 0.42), 150))), 0, 1), (peak(fade(load(496188, 0, 0.4), b=0.15)), 0.02, 0.5))),
    # Grand tambour roulé (craigsmith) et cymbale aux mailloches de laine (josh.stovall), tenus.
    "drum": peak(loop(even(load(486244, 5.6, 3.0), 0.3), 0.6)),
    "cymbal": peak(loop(even(highpass(load(711620, 3.8, 1.6), 120)), 0.4)),
    # La même cymbale qui s'éteint.
    "shine": peak(fade(highpass(load(711620, 4.4, 2.8), 120), b=1.6)),
    # Un colis qui s'ouvre (CrownieYT), du papier déchiré (edschaefer, desktopepics).
    "burst": peak(mix((peak(fade(load(441649, 0.17, 0.5), b=0.25)), 0, 1), (peak(fade(highpass(load(343098, 0.16, 0.44), 120), b=0.12)), 0.02, 0.8), (peak(fade(highpass(load(737178, 1.7, 0.45), 120), b=0.2)), 0.2, 0.6))),
    # Du papier froissé, pour les morceaux qui retombent (aldenroth2).
    "paper": peak(fade(highpass(load(272015, 0.2, 2.4), 200), 0.1, 1.5)),
    # Couvercle (lucario7631).
    "lid": peak(fade(load(473810, 0.4, 0.42), b=0.15)),
    # Glissando de harpe (oggraphics), une corde de harpe, do 6 (Shōtotsu).
    "gliss": peak(fade(load(610703, 0, 2.7), b=1.4)),
    "harp": peak(fade(load(689481, 0, 1.5), 0.002, 0.8)),
    # Glockenspiel, sol 7, et violons pincés, sol 5 (Versilian Studios).
    "glock": peak(fade(load(373369, 0, 1.6), 0.001, 0.9)),
    "pizz": peak(fade(highpass(load(374532, 0.035, 0.45), 120), 0.002, 0.2)),
    # Carillon effleuré à la main (DJczyszy).
    "chimes": peak(fade(highpass(load(460482, 0.3, 2.8), 300), 0.25, 1.6)),
}

GAP = np.zeros((int(0.12 * RATE), 2))
out, at, table = [GAP], len(GAP), []
for name, x in clips.items():
    table.append(f"  {name}: [{at / RATE:.3f}, {len(x) / RATE:.3f}],")
    out += [x, GAP]
    at += len(x) + len(GAP)
raw = np.vstack(out).astype(np.float32).tobytes()
subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "f32le", "-ac", "2", "-ar", str(RATE), "-i", "-", "-c:a", "libmp3lame", "-b:a", "112k", "-map_metadata", "-1", OUT], input=raw, check=True)
print("\n".join(table))
