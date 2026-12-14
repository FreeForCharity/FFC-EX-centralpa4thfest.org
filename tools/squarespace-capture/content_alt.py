"""Give copied content images descriptive alt text.

Squarespace left content images with alt="" and gallery images with their
file name as alt ("KevinReilly_Fireworks.jpg"). Screen readers then say
nothing, or read out a file name. This script sets:

- a written description for each named content image (CONTENT below);
- "<Event> photo by <Photographer>" for gallery photos named that way;
- "Central PA 4th Fest" for the footer logo.

Section background images (elementtiming="nbf-background") are decorative
and keep alt="". Idempotent; run from the repo root.
"""

import glob
import re

CONTENT = {
    "04-flag-beaver-stadium": "An American flag flying outside Beaver Stadium",
    "09-parade-color-guard-post245": "American Legion Post 245 color guard with flags in the parade",
    "JamesValent_Entertainment": "Spectators in lawn chairs enjoying the entertainment",
    "Kevin_Reilly_4thFest2023_Fireworks2": "Fireworks over the stadium at the 2023 4th Fest",
    "Kevin-Reilly-4thFest2023_Fireworks": "Fireworks over the stadium at the 2023 4th Fest",
    "07-parade-float-bubbles": "Children playing in bubbles at the 4th Fest",
    "01-4k-start-line": "Runners at the start line of the Firecracker 4K",
    "06-4k-shirt-pickup": "Volunteers handing out Firecracker 4K race shirts",
    "08-carshow-teal-wagon-stadium": "A teal classic station wagon at the car show by the stadium",
    "2023_4th_FEST_VALENT-9468": "A vintage car with an American flag in the 2023 parade",
    "2023_4th_FEST_VALENT-9483": "Scouts carrying a Lemont banner in the 2023 parade",
    "image-asset-85d8e74f15": "Close-up of American flag fabric",
    "Carolyn-Todd-Larson-4thFest2023_Race": "Firecracker 4K runners in their race shirts",
    "Carolyn_Todd-Larson_Volunteer": "Volunteers setting out water cups for 4K runners",
    "JohnLarson_HotDog": "Volunteers serving hot dogs at the 4th Fest",
    "4thFest_Logo": "Central PA 4th Fest",
}

EVENTS = {
    "fireworks": "Fireworks",
    "parade": "Parade",
    "events": "Event",
    "event": "Event",
    "entertainment": "Entertainment",
    "volunteer": "Volunteers",
    "hotdog": "Hot dog stand",
    "rollerderby": "Roller derby",
    "4k": "Firecracker 4K",
}

GENERIC = {
    "02-fireworks-a": "Fireworks over the stadium",
    "10-fireworks-b": "Fireworks over the stadium",
    "03-carshow-red-hotrod": "A red hot rod at the car show",
    "05-parade-scouts-flags": "Scouts and families watching the parade",
    "Look Ma No Hands-2": "A BMX rider doing a stunt in midair",
    "Chris Taschner_TownSquare": "Families walking downtown during the 4th Fest, photo by Chris Taschner",
    "Chris Taschner_YachtlyCrew": "Yachtly Crew, photo by Chris Taschner",
    "Chris Taschner_AdieMartinez": "Adie Martinez, photo by Chris Taschner",
    "Chris Taschner_GabeStillman": "Gabe Stillman, photo by Chris Taschner",
}


def stem(src):
    name = src.rsplit("/", 1)[-1].rsplit(".", 1)[0]
    return re.sub(r"-[0-9a-f]{10}$", "", name)


def photographer(name):
    # "KevinReilly" -> "Kevin Reilly"; "Carolyn Todd-Larson" stays.
    return re.sub(r"(?<=[a-z])(?=[A-Z])", " ", name.replace("_", " ")).strip()


def gallery_alt(alt):
    base = alt.rsplit(".", 1)[0]
    if base in GENERIC:
        return GENERIC[base]
    if base in CONTENT:
        return CONTENT[base]
    m = re.match(r"^(.+?)_([A-Za-z0-9]+?)\d*$", base)
    if not m:
        return None
    who, what = m.group(1), m.group(2).lower()
    event = EVENTS.get(what)
    if not event:
        return None
    return f"{event} photo by {photographer(who)}"


def fix_img(tag):
    if 'elementtiming="nbf-background"' in tag:
        return tag
    a = re.search(r'\balt="([^"]*)"', tag)
    s = re.search(r'\b(?:data-src|src)="([^"]+)"', tag)
    if not a or not s:
        return tag
    alt = a.group(1)
    new = None
    if alt == "":
        new = CONTENT.get(stem(s.group(1)))
    elif re.search(r"\.(jpe?g|png|webp|gif)$", alt, re.I):
        new = gallery_alt(alt)
    if not new:
        return tag
    return tag[: a.start(1)] + new + tag[a.end(1) :]


def main():
    changed = 0
    for f in glob.glob("public/**/index.html", recursive=True):
        html = open(f, encoding="utf-8").read()
        out = re.sub(r"<img\b[^>]*>", lambda m: fix_img(m.group(0)), html)
        if out != html:
            open(f, "w", encoding="utf-8").write(out)
            changed += 1
    print(f"content_alt: updated {changed} files")


if __name__ == "__main__":
    main()
