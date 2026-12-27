"""Dadi's offline brain.

She only ever speaks Dogri that is in the phrase book or that someone taught her.
If she does not know a word she says so and asks to be taught.
"""
import random
import re
import unicodedata

FRAME_WORDS = set(
    "what is do you say how for in the called word dogri tell me a of to please "
    "kya kehte kahte kehne hain hai mein me ko nu kaise bolte bolo batao bataiye ka ki matlab shabd "
    "क्या कहते हैं है में को कैसे बोलते बोलो बताओ डोगरी का की मतलब शब्द".split()
)


def norm(text):
    text = unicodedata.normalize("NFC", text or "").lower()
    text = re.sub(r"[।॥ऽ]", "", text)
    text = re.sub(r"['’ʼ]", "", text)
    text = re.sub(r"[^\w\s\u0900-\u097F]", " ", text)
    return " ".join(text.split())


def _has(text, *needles):
    padded = f" {text} "
    return any(f" {norm(n)} " in padded for n in needles)


def meanings(item):
    out = []
    for field in (item.get("hi") or "", item.get("en") or ""):
        out += [norm(part) for part in field.split("/")]
    out += [norm(a) for a in item.get("alias", [])]
    return [m for m in out if m]


def find_meaning(text, items):
    """Longest Hindi or English meaning that appears in the text as whole words."""
    best = None
    for item in items:
        for meaning in meanings(item):
            if _has(text, meaning) and (best is None or len(meaning) > best[0]):
                best = (len(meaning), item)
    return best[1] if best else None


def match_known(dogri, items):
    """Return the known item whose Dogri matches this line, allowing '...' as a name slot."""
    target = norm(dogri)
    if not target:
        return None
    for item in items:
        if "..." in item["dogri"]:
            before, after = (norm(p) for p in item["dogri"].split("...", 1))
            if re.fullmatch(rf"{re.escape(before)} \S+(?: \S+)? {re.escape(after)}", target):
                return item
        elif norm(item["dogri"]) == target:
            return item
    return None


def _say(item, hi, en, mood="happy", dogri=None, suggest_teach=False):
    return {
        "dogri": dogri or (item["dogri"] if item else ""),
        "phrase_id": item["id"] if item else None,
        "origin": item.get("origin", "source") if item else None,
        "hi": hi,
        "en": en,
        "mood": mood,
        "suggest_teach": suggest_teach,
    }


def reply(text, items, rng=random):
    by_id = {i["id"]: i for i in items}
    t = norm(text)

    if _has(t, "mujhe maarte", "mujhe marta", "mujhe marte", "hits me", "hurts me", "hurt me", "मुझे मारते", "मुझे मारता",
            "मुझे मारती", "marna chahta", "marna chahti", "want to die", "kill myself", "मरना चाहता", "मरना चाहती"):
        return _say(None,
                    "बच्चे, ये बात अकेले मत रखो। अभी किसी बड़े को बताओ जिस पर तुम्हें भरोसा है, या 1098 पर फ़ोन करो। ख़तरा हो तो 112।",
                    "Little one, don't carry this alone. Tell a grown-up you trust right now, or call Childline on 1098. In danger, call 112.",
                    mood="calm")

    if _has(t, "dogri", "डोगरी") and not _has(t, "nahi aati", "नहीं आती", "can t speak", "cant speak", "sikhao", "सिखाओ", "teach me"):
        core = " ".join(w for w in t.split() if w not in FRAME_WORDS)
        found = (find_meaning(core, items) if core else None) or find_meaning(t, items)
        # "what is X in Dogri" for an unknown X must not match on the question word alone.
        if found and core and not find_meaning(core, items) and len(core.split()) == 1 and found["id"] in ("keh", "ki", "kun"):
            found = None
        if found:
            return _say(found, "ये लो! अब मेरे साथ बोलो।", "Here you go! Now say it with me.", mood="proud")
        if core:
            return _say(None, "ये शब्द मुझे पक्का नहीं पता, और दादी झूठ नहीं बोलती। घर में किसी से पूछकर मुझे सिखा दो!",
                        "I'm not sure of that word, and Dadi doesn't make things up. Ask someone at home and teach me!",
                        suggest_teach=True)

    name = re.search(r"(?:mera naam|mera naan|mera nam|my name is|मेरा नाम|मेरा नां)\s+(\S+)", t)
    if name and name.group(1) not in ("kya", "क्या"):
        who = name.group(1).title()
        line = by_id["naam"]["dogri"].replace("...", who)
        return _say(by_id["naam"], f"वाह {who}, कितना प्यारा नाम! डोगरी में ऐसे बोलो।",
                    f"Oh {who}, what a lovely name! Say it like this in Dogri.", mood="proud", dogri=line)

    if _has(t, "tumhara naam", "aapka naam", "tera naam", "your name", "who are you", "तुम्हारा नाम", "आपका नाम", "तुंदा केह् नां ऐ"):
        return _say(by_id["naam"], "मैं दादी हूँ, और क्या! अब तुम अपना नाम बताओ।", "I'm Dadi, who else! Now tell me your name.",
                    dogri=by_id["naam"]["dogri"].replace("...", "दादी"))

    if _has(t, "pairipe", "pairi pe", "पैरिपे", "pranam", "प्रणाम", "charan sparsh"):
        return _say(by_id["khara"], "जीते रहो! इतने अच्छे संस्कार! मैं एकदम ठीक हूँ।", "Bless you! Such good manners! I am very well.", mood="proud")

    if _has(t, "how are you", "kaise ho", "kaisi ho", "kaisi hain", "kya haal", "कैसी हो", "कैसे हो", "कैसी हैं", "क्या हाल", "केह् हाल", "keh haal"):
        return _say(by_id["khara"], "मैं ठीक हूँ, बस घुटने शिकायत करते हैं। और तुम?", "I'm fine, only my knees complain. And you?")

    if _has(t, "sorry", "maaf", "maafi", "माफ़", "माफ", "माफ़ी", "माफी"):
        return _say(by_id["maaf"], "चल, माफ़ किया! पर पहले डोगरी में बोल।", "All right, forgiven! But first say it in Dogri.", mood="scold")

    if _has(t, "thank you", "thanks", "shukriya", "dhanyavad", "धन्यवाद", "शुक्रिया"):
        return _say(by_id["shukriya"], "दादी को शुक्रिया? अरे, बस रोज़ मिलने आया करो!", "Thanking your Dadi? Just come and see me every day!", mood="proud")

    if _has(t, "bye", "goodbye", "alvida", "अलविदा", "khara phi", "खरा फ्ही"):
        return _say(by_id["khara-phi"], "जाओ, पर कल फिर आना। और स्वेटर पहनकर!", "Off you go, but come back tomorrow. And wear a sweater!")

    if _has(t, "i love you", "pyaar", "pyar", "प्यार", "हिरख", "love you"):
        return _say(by_id["hirakh"], "मेरा बच्चा! डोगरी में प्यार को ये कहते हैं।", "My dear child! This is the Dogri word for love.", mood="proud")

    if _has(t, "bhook", "bhukh", "bhookh", "भूख", "hungry", "khana", "खाना", "food"):
        return _say(by_id["chaul"], "भूख लगी है? पहले बताती क्यों नहीं! आ, चावल खा ले।", "Hungry? Why didn't you say so! Come, have some rice.", mood="scold")

    if _has(t, "story", "kahani", "कहानी"):
        out = _say(by_id["haan"], "हाँ हाँ! कहानी वाला पन्ना खोलो, मैं सुनाती हूँ।", "Yes, yes! Open the Stories page and I'll tell you one.")
        out["go"] = "stories"
        return out

    if _has(t, "nahi aati", "नहीं आती", "can t speak dogri", "cant speak dogri"):
        return _say(by_id["dogri-nei"], "नहीं आती? देखो, अभी तो तुमने पहला वाक्य सीख लिया!", "You can't? Look, you just learned your first sentence!", mood="proud")

    if _has(t, "namaste", "नमस्ते", "hello", "hi", "hey", "namaskar", "नमस्कार"):
        return _say(by_id["haal"], "आ गए मेरे बच्चे! बताओ, क्या हाल है?", "There you are, my child! Tell me, how are you?")

    if _has(t, "theek", "thik", "ठीक", "fine", "good", "badhiya", "बढ़िया", "accha", "अच्छा"):
        return _say(by_id["khara"], "बहुत अच्छा! अब यही डोगरी में बोलो।", "Very good! Now say the same thing in Dogri.")

    known = match_known(text, items)
    if known:
        return _say(known, "अरे वाह! तुमने तो डोगरी बोली!", "Oh my! You spoke Dogri!", mood="proud")

    pick = rng.choice([i for i in items if "..." not in i["dogri"]])
    return _say(pick, f"मेरे कान ज़रा कमज़ोर हैं! तब तक ये सीखो, मतलब: {pick['hi'].split('/')[0].strip()}",
                f"My ears are a bit weak! Meanwhile learn this one. It means: {(pick.get('en') or pick['hi']).split('/')[0].strip()}")
