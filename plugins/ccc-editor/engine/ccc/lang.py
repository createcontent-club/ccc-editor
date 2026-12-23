"""Jezički paketi (CCC 3.12.: klijent traži italijanski; plugin sam prepoznaje jezik, klijent ništa ne bira).

Sve što zavisi od jezika govora je OVDE: poštapalice, mucanje, ćaskanje oko snimanja, pomoćne reči titla, Whisper
podsetnici, reči za ideje hooka. Ostatak engine-a (rezovi po zvuku, kamera, raspored, zvuk, render) ne zavisi od jezika.

Aktivni jezik: `use(code)` (Job.load i prepare ga postave iz project.json → "language"), `cur()` ga vraća.
Funkcije koje imaju projekat pri ruci mogu i `pack(p.get("language"))`.
Novi jezik: novi `Pack(...)` u PACKS + test u tests/test_engine.py (LanguageTest).
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field

SUPPORTED = ("en", "it")
NAMES = {"en": "English", "it": "Italian"}
MIN_PROB = 0.6  # Whisper prepoznavanje jezika: ispod ovoga ostaje engleski (nesiguran uzorak, muzika, kratak snimak)


def norm(t: str) -> str:
    """Reč za poređenje: mala slova, slova SVIH jezika (perché, è, città), cifre, $ i apostrof.
    (Ranije [^a-z0-9$'] — italijanska slova sa akcentom su nestajala: "è" → "", "perché" → "perch".)"""
    t = t.lower().replace("’", "'")
    return re.sub(r"[^\w$']|_", "", t)


def words_of(text: str) -> list[str]:
    """Reči teksta za poređenje (hook ↔ govor), sa slovima svih jezika."""
    return re.findall(r"[^\W_]+(?:'[^\W_]+)*", str(text).lower().replace("’", "'"))


@dataclass(frozen=True)
class Pack:
    code: str
    # ---- sečenje (cut.py)
    fillers: frozenset            # samo glasovne poštapalice (um, ehm) — nikad reči sa značenjem (like, tipo)
    repeat_ok: frozenset          # namerno ponavljanje nije mucanje ("very very", "no no")
    stutter_words: frozenset      # ponovljena FUNKCIJSKA reč = mucanje ("the the", "il il")
    edge_chatter: frozenset       # ćaskanje na ivicama snimka ("Okay, ready", "Ok, partiamo")
    chatter_tail: frozenset       # reč na kraju prekinutog pokušaja ("…okay", "…scusa")
    markers: frozenset            # cela rečenica od ovih reči usred monologa = oznaka između pokušaja
    thanks: frozenset             # "Thank you." / "Grazie." usred monologa = nekom van kadra
    # ---- Whisper (transcribe.py)
    filler_prompt: str
    number_prompt: str
    # ---- titlovi i hook
    caption_stop: frozenset       # Minimal: pomoćne reči nikad nisu "glavna reč"
    hook_stop: frozenset          # hook ↔ govor: reči bez sadržaja
    # ---- ideje za hook (hook_ideas.py)
    lead: re.Pattern
    filler_re: re.Pattern
    cta: re.Pattern
    strong: re.Pattern
    numbers: re.Pattern
    you: re.Pattern
    subord: re.Pattern
    stop_end: frozenset
    break_before: frozenset
    split_at: tuple = field(default=())
    # ---- plan vizuala Split/Dynamic (planner.py, dynamic.py, visuals.py, story.py) — 3.12.
    not_names: frozenset = frozenset("""i i'm i've i'd i'll ok okay ai ceo cta tv us usa uk eu since and but so the this
        that now here there then because which who what when like just also even you your they their we our it its if
        or""".split())
    follow_cta: re.Pattern = re.compile(r"\bfollow\s+(me|us|along|for\s+more)\b|\bhit\s+follow\b|\bfollow\s+(the\s+)?(page|account)\b")
    search_act: re.Pattern = re.compile(r"\bsearch(ed|es|ing)?\s+(for|the|on|google|it|your|their|a|an)\b|\bgoogl(e|ed|ing)\s+"
                                        r"(it|you|your|them|the|for)\b|\blook(ed|ing)?\s+(it|you|them|\w+)\s+up\b|\bsearching\b")
    hook_split: frozenset = frozenset("if because when but so unless until while and or then which".split())
    hook_filler: frozenset = frozenset("""here are is the a an you your i my we to of in on for and if that this it must want
        get be do can will just how what why so but""".split())
    num_words: frozenset = frozenset("""one two three four five six seven eight nine ten hundred thousand thousands million
        millions billion first second third""".split())
    turn_words: tuple = ("but", "however", "yet")
    visual_filler: frozenset = frozenset("""the a an your my our so and but or to of in on it this that we you i is are what's
        what how why who""".split())
    comment_words: frozenset = frozenset({"comment"})
    asks: tuple = (("tell", "me"), ("let", "me", "know"), ("drop", "a"), ("comment", "below"), ("in", "the", "comments"))
    versus: re.Pattern = re.compile(r"\b(vs|versus)\b")
    vt_features: tuple = (r"\bnew\s+(update|features?)\b", r"\b(feature|number (one|two|three|four))\b")
    vt_framework: tuple = (r"\b(two|three|four|five|six|seven|[2-9])\s+(\w+\s+)?(steps?|things|ways|tips|rules|mistakes|"
                           r"features|pillars|lessons|reasons|builds|tools)\b",
                           r"\bnumber\s+(one|two|three|four|five)\b|\b(one|two|three|four)\.\s")
    vt_ai: str = r"\b(skill|prompt|can|built|agent)\b"


def _set(s: str) -> frozenset:
    return frozenset(s.split())


EN = Pack(
    code="en",
    fillers=_set("um uh uhm umm uhh erm er ah ahh hmm hm mm mhm eh"),
    repeat_ok=_set("that had is very really so no yeah yes bye ha go okay ok"),
    stutter_words=_set("""i a an the to and but or of in on at it its it's im i'm we you they he she this my your our for
        with if as be we're you're they're there what when how can do did was are"""),
    edge_chatter=_set("""all right alright allright okay ok yeah yep yes so um uh click cut bye test testing ready action go
        and i one two three hmm mm uhh umm oh okayokay good cool"""),
    chatter_tail=_set("okay ok sorry wait again alright yeah"),
    markers=_set("okay ok alright sorry wait again"),
    thanks=_set("thank you thanks"),
    filler_prompt="Umm, let me think like, hmm... Okay, here's what I'm, like, thinking. Uh, so, you know, I mean.",
    number_prompt=("Thirty six hundred dollars. One hundred and fifty thousand dollars. Twelve percent. "
                   "Nineteen ninety nine. Two thousand and twenty five."),
    caption_stop=_set("""a an the and or but so if then than that this these those to of in on at by for with from up down
        out over into as is are was were be been being am do does did done have has had having will would can could should
        may might must shall i me my mine you your yours he him his she her hers it its we us our ours they them their
        theirs what which who whom whose when where why how not no yes just very really also too all any some each every
        more most much many such own same other there here about like get got go going gonna let let's i'm you're it's
        that's don't can't won't didn't because versus though although while until unless since whether actually
        basically literally maybe even only still already again ever never always okay ok yeah"""),
    hook_stop=_set("""a an the and or but to of in on for with is it this that you your i my we how what why just now can
        do be are was will get from at"""),
    lead=re.compile(r"^(?:(?:and|so|but|okay|ok|alright|all right|well|now|also|yeah|yes|plus|then|like|look|listen|"
                    r"honestly|basically|actually)\b[,]?\s+)+", re.I),
    filler_re=re.compile(r"\b(?:um+|uh+|erm|you know,?|i mean,?|kind of|sort of)\s*", re.I),
    cta=re.compile(r"\b(?:comment|follow|subscribe|link in (?:my )?bio|dm me|if you want (?:access|this|the)|"
                   r"save this|share this|let me know|check out my)\b", re.I),
    strong=re.compile(r"\b(?:secret|mistake|never|stop|nobody|everyone|why|how|best|worst|craziest|crazy|insane|real|"
                      r"free|only|first|new|just|finally|biggest|fastest|easiest|truth|wrong|actually|without)\b", re.I),
    numbers=re.compile(r"\d|\$|%|\b(?:one|two|three|four|five|ten|hundred|thousand|million|billion)\b", re.I),
    you=re.compile(r"\byou(?:r|'re)?\b", re.I),
    subord=re.compile(r"^(?:while|if|when|because|although|though|since|as|after|before|unless|whereas|once)\b", re.I),
    stop_end=_set("""a an the and or but to of in on at for with your my is are was that this it so because from by as if
        into can will you i we they its it's their our be has have than then about going gonna who which what when
        just also not actually sure
        two three four five six seven eight nine ten led"""),
    break_before=_set("""in on at for with that which who from by into while when because right and but so or like than to
        after before without until where if"""),
    split_at=(", because ", " because ", ", but ", " but ", ", and ", ", so ", ", which ", " which ", "; ", ": ", ", "),
)

# Italijanski (3.12.): poštapalice samo glasovne (ehm, mmh); "cioè, tipo, allora, praticamente" imaju i pravo
# značenje, pa ih rez ne dira (kao "like" u engleskom) — samo ideje za hook ih skidaju sa početka rečenice.
IT = Pack(
    code="it",
    fillers=_set("ehm ehmm emm eh ehh uhm um umm mh mmh mm mmm hmm hm ah ahh"),
    repeat_ok=_set("no sì si molto proprio così ok okay dai via piano ciao bene ecco grazie mai sempre tanto poco ha ah"),
    stutter_words=_set("""il lo la i gli le l' l un uno una un' di a da in con su per tra fra e ed o ma che se non mi ti si
        ci vi io tu lui lei noi voi è sono del della dei delle al alla nel nella questo questa quello quella come quando
        perché cosa"""),
    edge_chatter=_set("""ok okay allora va bene vabbè vabbe sì si no ehm eh mm mmh dai pronto pronti via partiamo
        registriamo registra stop taglia ciak azione uno due tre aspetta scusa scusate ecco perfetto ottimo e test prova
        rifaccio ancora cut action go yeah"""),
    chatter_tail=_set("ok okay scusa scusate scusami aspetta rifaccio ancora"),
    markers=_set("ok okay scusa scusate aspetta rifaccio ancora"),
    thanks=_set("grazie mille"),
    filler_prompt="Ehm, allora, vediamo... Mmh, ecco, cioè, diciamo che, ehm, praticamente. Eh, sì.",
    number_prompt=("Tremilaseicento euro. Centocinquantamila euro. Dodici per cento. "
                   "Millenovecentonovantanove. Duemilaventicinque."),
    caption_stop=_set("""il lo la i gli le l' l un uno una un' di a da in con su per tra fra e ed o ma se che chi cui non
        né del dello della dei degli delle al allo alla ai agli alle dal dallo dalla dai dagli dalle nel nello nella nei
        negli nelle sul sullo sulla sui sugli sulle col coi mi ti si ci vi me te io tu lui lei noi voi loro mio mia miei
        mie tuo tua tuoi tue suo sua suoi sue nostro nostra nostri vostro vostra questo questa questi queste quello
        quella quelli quelle è sono sei siamo siete era erano essere stato stata ho hai ha abbiamo avete hanno avere
        fare fa fatto faccio come quando dove perché perche cosa quale quali quanto molto tanto poco più piu meno già
        gia ancora anche solo proprio così cosi poi allora quindi però pero ok okay sì no c'è qui qua lì là ecco tipo
        cioè diciamo praticamente veramente davvero"""),
    hook_stop=_set("""il lo la i gli le l' un una di a da in con su per e o ma che se non è sono tu ti tuo tua io mio mia
        noi come cosa perché qui ora può fare"""),
    # "ecco" ostaje ("Ecco perché…" = here's why); "perché" nije uvod zavisne rečenice (znači i "zašto")
    lead=re.compile(r"^(?:(?:allora|quindi|e|ma|ok|okay|dunque|beh|bene|poi|anche|cioè|tipo|praticamente|sì|"
                    r"insomma|guarda|ascolta|onestamente|in pratica)\b[,]?\s+)+", re.I),
    filler_re=re.compile(r"\b(?:ehm+|eh+|mmh+|m+h|cioè,?|diciamo,?|praticamente,?|in pratica,?|sai,?)\s*", re.I),
    cta=re.compile(r"\b(?:comm?enta(?:te)?|seguimi|seguici|segui|iscriviti|link in bio|scrivimi|scrivetemi|"
                   r"salva(?:lo|te)?|condividi|fammi sapere|fatemi sapere|dm)\b", re.I),
    strong=re.compile(r"\b(?:segreto|segreti|errore|errori|mai|smetti|nessuno|tutti|perché|come|migliore|migliori|"
                      r"peggiore|incredibile|assurdo|vero|verità|gratis|solo|primo|prima|nuovo|finalmente|facile|"
                      r"sbagliato|davvero|senza)\b", re.I),
    numbers=re.compile(r"\d|€|\$|%|\b(?:uno|due|tre|quattro|cinque|dieci|cento|mille|mila|milioni?|miliardi?)\b", re.I),
    you=re.compile(r"\b(?:tu|ti|tuo|tua|tuoi|tue|te|voi|vostro|vostra|vi)\b", re.I),
    subord=re.compile(r"^(?:mentre|se|quando|anche se|sebbene|poiché|dato che|dopo|finché|visto che)\b", re.I),
    stop_end=_set("""il lo la i gli le l' un una di a da in con su per tra e o ma che se non mi ti si ci tuo tua mio mia
        è sono del della dei al alla nel nella come più"""),
    break_before=_set("in su per con che da di mentre quando perché e ma o come senza dopo prima finché dove se a"),
    split_at=(", perché ", " perché ", ", ma ", " ma ", ", e ", ", quindi ", ", che ", "; ", ": ", ", "),
    not_names=_set("""io ok okay ai ceo cta tv usa uk ue e ma quindi il lo la i gli le un una questo questa quello quella
        ora qui lì poi perché che chi cosa quando come anche solo tu tuo tua voi loro noi nostro se o allora ecco"""),
    follow_cta=re.compile(r"\bseguimi\b|\bseguici\b|\bsegui(te)?\s+(il\s+)?(profilo|pagina|account)\b|"
                          r"\bclicca\s+(su\s+)?segui\b|\bfollow\b"),
    search_act=re.compile(r"\bcerc(a|ate|ato|ando|alo|ala|ali|ale)\s+(su|il|la|lo|i|le|gli|in|nel|nella|google|online)\b|"
                          r"\bgoogl(a|ato|alo|ala|ando)\b|\bsu\s+google\b"),
    hook_split=_set("se perché quando ma quindi finché mentre e o poi che"),
    hook_filler=_set("""ecco sono è il lo la i gli le un una tu ti tuo tua io mio mia noi di a da in con su per e se che
        questo questa deve vuoi avere essere fare può puoi solo come cosa perché quindi ma"""),
    num_words=_set("""uno due tre quattro cinque sei sette otto nove dieci cento mille mila milione milioni miliardo
        miliardi primo secondo terzo prima seconda terza"""),
    turn_words=("ma", "però", "tuttavia", "eppure"),
    visual_filler=_set("""il lo la i gli le l' un una di a da in con su per e o ma che se non è sono tuo tua tuoi mio mia
        nostro noi tu io questo questa cosa come perché chi"""),
    comment_words=_set("commenta commentate comenta"),
    asks=(("fammi", "sapere"), ("fatemi", "sapere"), ("scrivimi",), ("scrivetemi",), ("nei", "commenti"),
          ("lascia", "un"), ("dimmi",), ("ditemi",)),
    versus=re.compile(r"\b(vs|versus|contro|rispetto\s+a)\b"),
    vt_features=(r"\bnuov[oaie]\s+(aggiornamento|funzion[ei]|funzionalità)\b",
                 r"\b(funzione|funzionalità|numero (uno|due|tre|quattro))\b"),
    vt_framework=(r"\b(due|tre|quattro|cinque|sei|sette|[2-9])\s+(\w+\s+)?(passi|passaggi|cose|modi|consigli|regole|errori|"
                  r"funzioni|pilastri|lezioni|motivi|strumenti|segreti|step)\b",
                  r"\bnumero\s+(uno|due|tre|quattro|cinque)\b|\b(primo|secondo|terzo|quarto)\s+(errore|passo|consiglio|"
                  r"punto|motivo|segreto)\b"),
    vt_ai=r"\b(skill|prompt|può|puoi|crea|agente|automatizza)\b",
)

PACKS = {"en": EN, "it": IT}
_active = "en"


def supported(code: str | None) -> bool:
    return (code or "") in PACKS


def use(code: str | None) -> str:
    """Postavi aktivni jezik (nepoznat → engleski paket). Vraća kod koji je aktivan."""
    global _active
    _active = code if code in PACKS else "en"
    return _active


def cur() -> Pack:
    return PACKS[_active]


def pack(code: str | None = None) -> Pack:
    return PACKS.get(code or _active, EN)
