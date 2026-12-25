// Kin. Sixteen words lie on sixteen stones, four families of four, and nobody has written down who belongs to whom.
import { M, tray, tile, line, ring, disc, poly, text, rr, mix, shade, fine, fade, clamp, lerp, easeOut } from '../lib.js';
import { made, settle } from '../stage/place.js';

/* ---------- the families ----------
   One to a line: how hard (1 to 4), the name as it is carved, the words that are dealt, and behind the bar the words of other families that belong here just as well (they are never
   dealt for this family, but a board on which they would make a second solution is not dealt either). A board remembers families and words by their number: add new families at the end,
   new words at the end of a line, never take one away. Whoever adds a word that also fits an older family writes it behind the bar there. */
const LIST = `1FRUIT:APPLE PEAR BANANA GRAPE MANGO CHERRY PEACH MELON|LEMON LIME TOMATO
1FARM ANIMALS:COW PIG SHEEP GOAT HEN HORSE DUCK DONKEY|BULL RAM CALF LAMB FOAL CHICK GOOSE ROOSTER PIGLET CAT STALLION COLLIE
1COLOURS:RED BLUE GREEN YELLOW PURPLE BROWN BLACK WHITE|LIME ROSE VIOLET GOLD SILVER LEMON PEACH CHERRY SALMON CREAM RUBY EMERALD COPPER JADE MUSTARD CHESTNUT SAPPHIRE HAZELNUT BRICK
1PARTS OF THE FACE:NOSE MOUTH EYE CHIN CHEEK LIP BROW FOREHEAD|BEARD TONGUE
1FURNITURE:TABLE CHAIR SOFA BED DESK SHELF CUPBOARD STOOL|MIRROR CRADLE COT BUNK SEAT
1WEATHER:RAIN SNOW WIND STORM FOG HAIL THUNDER FROST|SUN CLOUD ICE RAINBOW GALE TORNADO CYCLONE TYPHOON COLD
1IN THE FAMILY:MOTHER FATHER SISTER BROTHER AUNT UNCLE COUSIN SON|TWINS MUMMY BRIDE GROOM
1VEGETABLES:CARROT POTATO ONION CABBAGE PEA BEAN SPINACH LEEK|TOMATO PEPPER PUMPKIN LETTUCE CUCUMBER
1DRINKS:TEA COFFEE MILK WATER JUICE COCOA SODA LEMONADE|PUNCH
1SEEN ON SAFARI:LION ZEBRA ELEPHANT GIRAFFE RHINO HIPPO LEOPARD CHEETAH|TENT
1BIRDS:EAGLE OWL CROW SWAN PARROT ROBIN SPARROW PIGEON|DUCK HEN GOOSE CHICK CANARY ROOSTER PHOENIX
1INSECTS:ANT BEE FLY WASP BEETLE MOTH CRICKET MOSQUITO
1PARTS OF THE BODY:ARM LEG HAND KNEE ELBOW SHOULDER NECK FOOT|NOSE MOUTH EYE CHIN CHEEK LIP BROW FOREHEAD TONGUE TOE HEEL NAIL CALF HEART WRIST SPINE HAIR SOLE CROWN BLOOD
1NUMBERS:ONE TWO THREE FOUR SEVEN EIGHT NINE TEN|ZERO MILLION NIL SECOND
1DAYS OF THE WEEK:MONDAY TUESDAY THURSDAY FRIDAY SATURDAY SUNDAY
1MONTHS:MARCH APRIL MAY JUNE JULY AUGUST JANUARY OCTOBER
1SHAPES:CIRCLE SQUARE TRIANGLE OVAL CUBE CONE SPHERE STAR|DIAMOND PYRAMID HEART RING LINE ROUND
1TOOLS:HAMMER SAW DRILL PLIERS CHISEL AXE FILE|SPADE RAKE NAIL PLANE SCISSORS SCREW KNIFE BRUSH LEVEL RULER TAPE NEEDLE
1SPORTS:TENNIS HOCKEY RUGBY GOLF CRICKET BOXING ROWING FOOTBALL|BASKET BALLET SKATE
1INSTRUMENTS:PIANO GUITAR VIOLIN DRUM FLUTE TRUMPET CELLO HARP|TRIANGLE HORN BELL WHISTLE KEYBOARD
1ON THE DINNER TABLE:KNIFE FORK SPOON PLATE GLASS NAPKIN BOWL CUP|CANDLE PEPPER VASE BOTTLE BREAD WATER BUTTER FLOWER
1LENGTHS OF TIME:SECOND MINUTE HOUR DAY WEEK MONTH YEAR CENTURY|NIGHT MORNING EVENING
1COUNTRIES:FRANCE CHINA BRAZIL EGYPT INDIA PERU CANADA KENYA
1CITIES:PARIS LONDON ROME TOKYO CAIRO MADRID BERLIN MOSCOW
1TREES:OAK PINE BIRCH WILLOW MAPLE ELM BEECH ASH|CHERRY PEAR APPLE CHESTNUT WALNUT LEMON LIME ALMOND PEACH MANGO HOLLY HAZELNUT
1FLOWERS:ROSE TULIP DAISY LILY ORCHID POPPY VIOLET DAFFODIL
1JOBS:DOCTOR TEACHER BAKER FARMER NURSE LAWYER PILOT DENTIST|JUDGE ACTOR JUGGLER ACROBAT CLOWN CAPTAIN REFEREE ARCHER PIRATE KNIGHT KEEPER BISHOP SPY JAILER
1WAYS TO TRAVEL:CAR BUS TRAIN BICYCLE TRAM TAXI FERRY PLANE|KAYAK SLEIGH HORSE CAMEL DONKEY LIFT CANAL TIPTOE SKATE BALLOON
1IN THE BATHROOM:TOWEL SOAP SHOWER BATH TOILET SHAMPOO MIRROR SPONGE|TAP RAZOR COMB BRUSH PASTE WATER
1ON A SCHOOL DESK:PENCIL PEN RULER ERASER CRAYON MARKER|BOOK ATLAS LAPTOP COMPUTER GLUE SCISSORS BRUSH CLIP
1BABY ANIMALS:PUPPY KITTEN LAMB CALF FOAL CUB CHICK PIGLET
1IN THE SKY:SUN MOON CLOUD STAR RAINBOW COMET KITE BALLOON|PLANE EAGLE RAIN SNOW THUNDER DRAGON OWL CROW SWAN PARROT ROBIN SPARROW PIGEON MARS VENUS SATURN JUPITER STORM NIGHT WIND FOG HAIL
1ROOMS:KITCHEN BEDROOM BATHROOM HALL ATTIC CELLAR LOUNGE STUDY|CLASS CABIN
1FROM THE BAKERY:BREAD CAKE PIE BISCUIT BUN ROLL PASTRY MUFFIN|TOAST PANCAKE
1TOYS:DOLL TEDDY PUZZLE KITE BALL ROBOT YOYO BLOCKS|TRAIN BALLOON WHISTLE DICE
1IN THE SEA:WHALE SHARK DOLPHIN OCTOPUS LOBSTER SEAL TURTLE SQUID|SALMON TUNA COD TROUT SARDINE HERRING EEL CARP CRAB WAVE ISLAND FISH MERMAID ANCHOR
1DIRECTIONS:LEFT RIGHT UP DOWN NORTH SOUTH EAST WEST
1QUESTION WORDS:WHO WHAT WHERE WHEN WHY HOW WHICH
1THINGS TO READ:BOOK NOVEL DIARY ATLAS COMIC MAGAZINE POEM LETTER|STORY PASSPORT MAP NEWS PLAY RECIPE
2TASTES:SWEET SOUR SALTY BITTER SPICY|SHARP
2LANGUAGES:SPANISH FRENCH GERMAN ARABIC HINDI RUSSIAN CHINESE POLISH
2DANCES:WALTZ TANGO SALSA BALLET SAMBA TAP DISCO FLAMENCO|FOLK
2PLACES TO SLEEP:BED HAMMOCK TENT HOTEL COT CRADLE BUNK HOSTEL|SOFA NEST CABIN DEN BEDROOM
2ON THE BEACH:SAND SHELL TOWEL BUCKET WAVE CRAB SPADE PARASOL|SUN TIDE STONE SEA GLASSES SEAL TURTLE BALL
2MADE FROM MILK:CHEESE BUTTER YOGURT CREAM CUSTARD|TOFFEE COCOA PANCAKE
2SPICES:PEPPER GINGER CINNAMON CLOVE NUTMEG SAFFRON VANILLA CUMIN|MUSTARD
2PRECIOUS STONES:DIAMOND RUBY EMERALD SAPPHIRE OPAL PEARL JADE TOPAZ
2KINDS OF FISH:SALMON TUNA COD TROUT SARDINE HERRING EEL CARP|SHARK SOLE
2PLANETS:MARS VENUS SATURN JUPITER EARTH MERCURY NEPTUNE
2CHESS PIECES:KING QUEEN ROOK BISHOP KNIGHT PAWN|HORSE
2IN A PACK OF CARDS:ACE JACK QUEEN KING JOKER SPADE HEART CLUB|DIAMOND ONE TWO THREE FOUR SEVEN EIGHT NINE TEN
2ANIMAL SOUNDS:BARK MEOW MOO ROAR PURR GROWL HISS QUACK
2THEY MELT:ICE SNOW BUTTER CANDLE SNOWMAN ICICLE GLACIER|CHEESE GOLD SILVER IRON LEAD TIN COPPER STEEL FROST HAIL GLASS
2SHARP THINGS:KNIFE NEEDLE RAZOR THORN SWORD CLAW AXE|SAW SCISSORS NAIL CHISEL SPEAR CACTUS DART FORK PENCIL HOOK ICICLE
2WAYS TO COOK:BOIL FRY ROAST GRILL BAKE STEAM STEW POACH|TOAST
2ON A SHIP:ANCHOR SAIL DECK MAST CAPTAIN CABIN RUDDER|BOW FLAG PIRATE ENGINE BRIDGE BUNK KITCHEN HAMMOCK
2AT THE CIRCUS:CLOWN JUGGLER ACROBAT TENT RING TRAPEZE|LION ELEPHANT HORSE TICKET TIGER BALL SEAL NET
2AT THE THEATRE:STAGE CURTAIN ACTOR PLAY SCENE AUDIENCE|TICKET SEAT WINGS OPERA MUSICAL COMEDY MASK
2AT A WEDDING:BRIDE GROOM RING CAKE VEIL GUEST KISS VOWS|PARTY RICE ROSE WITNESS PROMISE
2AT THE AIRPORT:PILOT PASSPORT GATE RUNWAY LUGGAGE TICKET CUSTOMS|PLANE TAXI SCREEN
2WORN ON THE HEAD:HAT HELMET CROWN CAP WIG HOOD TURBAN|VEIL TIARA GLASSES MASK HAIR
2WORN ON THE FEET:SHOE BOOT SLIPPER SANDAL SOCK SKATE CLOG
2JEWELLERY:RING NECKLACE BRACELET EARRING BROOCH TIARA|CROWN PEARL WATCH DIAMOND RUBY EMERALD SAPPHIRE OPAL JADE TOPAZ GOLD SILVER
2FABRICS:COTTON SILK WOOL LINEN VELVET LEATHER DENIM SATIN|LACE
2FOR BREAKFAST:CEREAL TOAST EGG PANCAKE PORRIDGE MUESLI|HONEY JAM COFFEE JUICE MILK TEA YOGURT BREAD ROLL MUFFIN BUTTER COCOA BANANA CHEESE BUN
2PARTS OF A TREE:ROOT TRUNK BRANCH LEAF BARK TWIG|CROWN CONE SEED CHERRY RING WOOD
2PARTS OF A CAR:WHEEL ENGINE BRAKE CLUTCH GEAR SEAT HORN|MIRROR BOOT TRUNK HOOD WINDOW KEY LIGHT SPEAKER PISTON
2BY THE COMPUTER:MOUSE SCREEN KEYBOARD PRINTER LAPTOP SPEAKER|DESK
2BODIES OF WATER:LAKE RIVER OCEAN POND STREAM CANAL SEA BAY|DELTA OASIS GLACIER
2GREEN THINGS:GRASS FROG LETTUCE CACTUS LIME CUCUMBER|PEA LEAF SPINACH JADE CABBAGE BEAN PEAR TURTLE LEEK EMERALD FOREST PINE HOLLY MELON APPLE DRAGON
2YELLOW THINGS:LEMON BANANA CANARY MUSTARD CHICK YOLK|DAFFODIL SUN CHEESE GOLD SAND BUTTER STAR HONEY CUSTARD MELON SAFFRON BEE TULIP
2RED THINGS:BLOOD TOMATO RUBY KETCHUP BRICK CHERRY|LOBSTER POPPY APPLE HEART FIRE ROSE LIP ROBIN MARS TULIP TONGUE
3CURRENCIES:DOLLAR POUND EURO YEN PESO RUPEE FRANC|CROWN COIN MARK
2MADE OF GLASS:WINDOW BOTTLE VASE LENS BULB JAR|MIRROR GLASSES SCREEN GLASS BOWL
2AT A FOOTBALL MATCH:GOAL REFEREE WHISTLE PENALTY CORNER KEEPER|BALL GLOVE CARD NET CAPTAIN GATE BOOT FLAG
2IN A COURT OF LAW:JUDGE JURY LAWYER WITNESS TRIAL VERDICT|CASE FINE
2IN THE DESERT:CAMEL OASIS DUNE NOMAD SCORPION MIRAGE|SAND SUN PYRAMID CACTUS TENT COBRA SPHINX VIPER
2IN A PIRATE STORY:TREASURE PARROT HOOK SWORD MAP FLAG ISLAND|CAPTAIN GOLD SAIL ANCHOR COIN CABIN SHARK DECK MAST
2WHEN YOU ARE ILL:FEVER COUGH FLU RASH HEADACHE SNEEZE COLD|DOCTOR BED NURSE
2WHERE ANIMALS LIVE:NEST DEN WEB HIVE BURROW KENNEL STABLE CAGE|SHELL POND SEA FOREST ZOO OCEAN LAKE TREE
2AT CHRISTMAS:SANTA REINDEER SLEIGH CAROL TINSEL HOLLY|STAR SNOW BELL CANDLE CARD STABLE TREE SNOWMAN BALL
2AT HALLOWEEN:PUMPKIN GHOST WITCH SKELETON VAMPIRE MASK|BLOOD MUMMY CANDLE MOON NIGHT WEB CAPE
2IN A FAIRY TALE:PRINCE WITCH DRAGON GIANT DWARF PRINCESS WOLF|FAIRY KING QUEEN FROG KNIGHT TROLL UNICORN MERMAID CROWN WAND GNOME FOREST
2TIMES OF DAY:MORNING NOON EVENING NIGHT DAWN DUSK MIDNIGHT
2NUTS:ALMOND WALNUT CASHEW PEANUT HAZELNUT CHESTNUT|NUTMEG
2METALS:IRON SILVER COPPER TIN LEAD ZINC STEEL GOLD|MERCURY
3HAVE TEETH:COMB SAW ZIP SHARK RAKE GEAR|MOUTH DENTIST LION TIGER WOLF HORSE VAMPIRE LEOPARD BEAR CAT COW PIG SHEEP GOAT HEN DUCK DONKEY ZEBRA ELEPHANT GIRAFFE RHINO HIPPO CHEETAH
3HAVE KEYS:PIANO MAP COMPUTER JAILER KEYBOARD|CAR LAPTOP PHONE HOTEL
3HAVE A FACE:CLOCK WATCH COIN CLIFF CUBE DOLL|MOON CLOWN MASK SPHINX SNOWMAN QUEEN KING JACK TEDDY DICE
3HAVE A NECK:BOTTLE GUITAR GIRAFFE SWAN VASE SWEATER|VIOLIN HORSE CELLO GOOSE CAMEL
3HAVE STRIPES:ZEBRA TIGER WASP BEE BADGER SKUNK|FLAG REFEREE
3THINGS YOU BREAK:PROMISE RECORD SILENCE RULE ICE HABIT|HEART GLASS BREAD PLATE WINDOW LEG ARM EGG NEWS WAVE DAWN CUP VASE BOTTLE ROOT FEVER
3THINGS YOU THROW:DART PARTY SPEAR DICE JAVELIN TANTRUM|BALL STONE PUNCH LIGHT BREAD KISS
3THINGS TO FOLLOW:LEADER RECIPE PATH TRAIL FASHION RULE|MAP STAR RIVER NEWS STORY
3THINGS YOU TELL:STORY LIE JOKE SECRET TRUTH TALE FORTUNE|NEWS RUMOUR
3THINGS YOU PAY:BILL FINE RENT TAX FARE TOLL|COIN CUSTOMS PENALTY DOLLAR POUND EURO YEN PESO RUPEE FRANC
3THINGS YOU SPREAD:JAM BUTTER HONEY RUMOUR WINGS NEWS|CHEESE LOVE CREAM MUSTARD JOY FEAR FLU TOFFEE PASTE COLD
3UNITS OF LENGTH:MILE INCH FOOT YARD METRE|HAND
3UNITS OF WEIGHT:OUNCE POUND TON GRAM STONE KILO
3KINDS OF DOG:POODLE BEAGLE BOXER HUSKY PUG TERRIER COLLIE BULLDOG
3SNAKES:PYTHON COBRA VIPER BOA ADDER MAMBA
3MYTHICAL CREATURES:UNICORN MERMAID PHOENIX TROLL SPHINX CENTAUR|DRAGON GIANT FAIRY DWARF WITCH VAMPIRE GNOME
3GREEK GODS:ZEUS HERA APOLLO ATHENA HADES POSEIDON EROS|PAN ATLAS
3KINDS OF FILM:WESTERN COMEDY HORROR THRILLER ROMANCE MUSICAL|CARTOON
3KINDS OF MUSIC:JAZZ ROCK BLUES REGGAE TECHNO OPERA SOUL FOLK|DISCO SALSA CAROL WALTZ TANGO SAMBA FLAMENCO MARCH
3GAMES AT A TABLE:CHESS POKER BINGO CHECKERS BRIDGE LUDO|PUZZLE
3STAR SIGNS:LEO ARIES TAURUS GEMINI VIRGO LIBRA PISCES|RAM BULL TWINS CRAB LION SCALES ARCHER FISH
4SIGNS OF THE ZODIAC:RAM BULL TWINS CRAB LION SCALES ARCHER FISH|GOAT SCORPION LEO ARIES TAURUS GEMINI VIRGO LIBRA PISCES
3GREEK LETTERS:ALPHA BETA GAMMA DELTA OMEGA SIGMA
3WAYS TO WALK:STROLL MARCH LIMP TIPTOE WANDER STAGGER HIKE|STEP
3WAYS TO LOOK:PEEK STARE GLANCE WATCH GAZE PEER|SPY EYE STUDY WITNESS
3WAYS TO SPEAK:WHISPER SHOUT MUMBLE YELL MUTTER CHAT|CRY ROAR BARK GROWL HISS
3VERY SMALL:TINY LITTLE MINI MICRO MINUTE TEENY
3VERY BIG:HUGE GIANT VAST ENORMOUS MASSIVE JUMBO
3CLEVER:BRIGHT SMART SHARP WISE QUICK GIFTED
3PAINTERS:PICASSO MONET GOYA DALI KAHLO WARHOL
3COMPOSERS:MOZART BACH CHOPIN VERDI HAYDN VIVALDI
3GASES:OXYGEN HELIUM HYDROGEN NITROGEN NEON METHANE|STEAM
3HAIRSTYLES:BUN BRAID BOB CURLS PONYTAIL FRINGE|WIG WAVE
3WORDS FROM BOXING:PUNCH RING GLOVE ROUND HOOK JAB|BELL CORNER TOWEL REFEREE
4WORDS FROM TENNIS:SERVE NET ACE SET COURT LOVE MATCH|BALL REFEREE LINE
3HOLD THINGS TOGETHER:GLUE TAPE NAIL SCREW STAPLE CLIP|KNOT ZIP LACE HOOK PASTE
3PUNCTUATION MARKS:COMMA COLON DASH HYPHEN BRACKET PERIOD
3ANCIENT EGYPT:PYRAMID MUMMY PHARAOH SPHINX PAPYRUS TOMB|CAT
3FOR A MAGICIAN:WAND RABBIT CAPE TRICK CARD|HAT GLOVE SAW MIRROR COIN RING SECRET
3FEELINGS:ANGER JOY FEAR LOVE PRIDE ENVY HOPE
3MALE ANIMALS:BULL RAM STAG STALLION ROOSTER
3COME AS A PAIR:TWINS TROUSERS GLASSES PLIERS JEANS SCISSORS|EARRING SOCK SHOE GLOVE BOOT SLIPPER SANDAL SKATE EYE WINGS CLOG
3WORDS FOR NOTHING:ZERO NIL NONE NOUGHT NULL|LOVE
3GO UP AND DOWN:LIFT YOYO SEESAW TIDE PISTON|ZIP WAVE BALLOON
3STORMS:GALE TORNADO CYCLONE TYPHOON THUNDER
4THINGS YOU DRAW:PICTURE CURTAIN BREATH SWORD LINE|BATH CARD CIRCLE SQUARE MAP TRIANGLE OVAL CUBE CONE SPHERE STAR WATER BLOOD CARTOON
4THINGS YOU PLANT:SEED TREE KISS BULB FLAG IDEA|OAK PINE BIRCH WILLOW MAPLE ELM BEECH ASH ROSE TULIP DAISY LILY ORCHID POPPY VIOLET DAFFODIL CARROT POTATO ONION CABBAGE PEA BEAN SPINACH LEEK FOOT
4PARTS OF A SHOE:SOLE HEEL LACE TONGUE TOE|EYE
3PARTS OF A BOOK:COVER SPINE PAGE TITLE CHAPTER INDEX|LINE LEAF STORY PICTURE
4GROUPS OF ANIMALS:HERD FLOCK PACK SWARM SCHOOL PRIDE COLONY
4BEFORE BALL:FOOT BASKET SNOW BASE EYE HAND|FIRE NET BUTTER GOLF TENNIS RUGBY CRICKET HAIR
4BEFORE FISH:JELLY GOLD STAR SWORD CAT SUN|CLOWN PARROT SHELL SILVER ROCK LION
4BEFORE FLY:BUTTER DRAGON HOUSE FIRE HORSE|MAY SAW
4BEFORE BERRY:STRAW BLUE BLACK RASP GOOSE CRAN
4BEFORE ROOM:BED BATH CLASS MUSH BALL WAITING|SHOWER SUN TEA COURT HOTEL ENGINE LEG PLAY ELBOW
4BEFORE BOARD:KEY SURF SNOW CUP SKATE BLACK|WHITE DASH CHESS BILL CLIP CARD DART STAR FOOT BREAD MOTHER
4BEFORE HOUSE:GREEN LIGHT TREE WARE FARM DOLL|CLUB GUEST WHITE PLAY COFFEE HEN OPERA GLASS ICE COURT TEA BATH
4BEFORE LIGHT:MOON DAY FLASH CANDLE STAR TRAFFIC|SUN LIME SKY GREEN RED NIGHT FIRE STAGE
4BEFORE CAKE:PAN CUP CHEESE FISH WEDDING RICE|CARROT SPONGE LEMON COFFEE POUND HONEY APPLE CREAM TEA ALMOND
4AFTER FIRE:PLACE WORKS ENGINE ALARM FLY WOOD|HOUSE MAN ARM BALL PROOF DRILL LIGHT STONE BRICK
4AFTER RAIN:BOW COAT DROP FALL FOREST STORM|WATER CLOUD PROOF GEAR
4AFTER SUN:FLOWER RISE SHINE SET GLASSES SCREEN|LIGHT DAY HAT BATH DOWN FISH BED
4AFTER BOOK:SHELF WORM MARK CASE SHOP|CLUB KEEPER COVER
4AFTER TOOTH:BRUSH PASTE ACHE PICK FAIRY
4AFTER SNOW:MAN BALL FLAKE DROP PLOUGH|STORM SHOE FALL WHITE
4AFTER DOOR:BELL STEP MAT KNOB WAY|MAN NAIL KEEPER
4AFTER WATER:FALL MELON COLOUR PROOF FRONT|MARK LILY WAY WHEEL BOTTLE BED GLASS
4HIDE AN ANIMAL:CROWN COWARD PLANT BOWL BEARD SCRATCH MILLION PIRATE|BOXING BOXER OXYGEN PUPPY GRAPE CUPBOARD MOTHER ELEPHANT PIGEON BEETLE CUBE GLASS MOSCOW BEECH TRAM BATH CRAYON PIGLET KITCHEN BATHROOM WHEN BUCKET GROWL ACROBAT TRAPEZE STAGE PASSPORT TICKET WHEEL KEYBOARD GRASS SANTA REINDEER GIANT STEEL TANTRUM GRAM BULLDOG ATHENA STAGGER MASSIVE PICASSO TAPE HYPHEN PYRAMID CAPE STALLION GLASSES HEEL CLASS KAYAK SHARE
4HIDE A NUMBER:MONEY KITTEN WEIGHT NETWORK CANINE PHONE OFTEN HEIGHT|CONE TENNIS TENT HONEY STONE MONET NONE CYCLONE HONEST
4HIDE A BODY PART:CHINA TULIP WHEEL PEARL LEGEND ALARM SNAIL TRIBE|PEAR BROWN FOREHEAD CHAIR HIPPO FOOTBALL YEAR FARMER CHINESE EARTH HEART SLIPPER NECKLACE EARRING GEAR HEADACHE CHESTNUT SPEAR TIPTOE CLIP FEAR SWARM FARM SHINE BEARD BEAR
4SAME BACKWARDS:LEVEL RADAR KAYAK CIVIC ROTOR NOON REFER MADAM|EYE BOB
4SOUND LIKE A LETTER:TEA SEA BEE PEA EYE WHY QUEUE
4SILENT FIRST LETTER:KNIGHT GNOME HOUR WRIST KNOT HONEST WRONG KNEE|KNIFE KNOB
4TWO DOUBLE LETTERS:BALLOON COFFEE TOFFEE ADDRESS SUCCESS RACCOON|FOOTBALL
4NO A E I O OR U:RHYTHM SKY GYM MYTH LYNX SPY CRY|FLY WHY FRY
4RHYME WITH BLUE:SHOE ZOO GLUE CLUE QUEUE TWO|BLUE SHAMPOO WHO STEW FLU SCREW
4RHYME WITH CHAIR:BEAR PEAR STAIR HAIR SHARE MARE|CHAIR SQUARE WHERE FARE STARE WARE
4RHYME WITH NIGHT:KITE WHITE LIGHT BITE KNIGHT HEIGHT|EIGHT RIGHT NIGHT MIDNIGHT BRIGHT WEIGHT
4RHYME WITH MOON:SPOON JUNE BALLOON TUNE CARTOON NOON|MOON NEPTUNE DUNE FORTUNE TYPHOON RACCOON`;
let FAM = null, FITS = null, GRADE = null;
/** Read the list, once, when the first board is dealt. */
function read() {
  if (FAM) return; FITS = new Map(); GRADE = [[], [], [], [], []];
  FAM = LIST.trim().split('\n').map((l, i) => {
    const [, g, name, w, more = ''] = /^(\d)([^:]+):([^|]*)\|?(.*)$/.exec(l), f = { name, g: +g, w: w.split(' ') }; GRADE[g].push(i);
    for (const x of f.w.concat(more ? more.split(' ') : [])) { const o = FITS.get(x); if (o) o.push(i); else FITS.set(x, [i]); } return f;
  });
}
const word = (s, t) => { read(); return FAM[s.f[s.k[t]]].w[s.w[t]]; }, name = (s, g) => { read(); return FAM[s.f[g]].name; };
/** The name as it is said. */
const spoken = n => (n[0] + n.slice(1).toLowerCase()).replace(/\b(egypt|christmas|halloween|greek)\b/g, x => x[0].toUpperCase() + x.slice(1)).replace('a e i o or u', 'A, E, I, O or U');
const and = l => l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1];

/* ---------- dealing ---------- */
/** Can these sixteen words, four by four, be sorted in one way only? No other family of the list may find four of them, unless they are just the four that lie together (sparrows are birds, and also in the sky),
    and the four families must not be able to trade. fam: the four; most: how many words may seem to fit two of them. */
function single(words, fam, most) {
  const n = new Map(); words.forEach((w, k) => { for (const i of FITS.get(w)) n.set(i, [...n.get(i) || [], k >> 2]); });
  for (const [i, l] of n) if (l.length > 3 && !fam.includes(i) && l.some(g => g !== l[0])) return false;
  const can = words.map(w => fam.map((i, g) => (FITS.get(w).includes(i) ? g : -1)).filter(g => g >= 0)).sort((a, b) => a.length - b.length); if (can.filter(c => c.length > 1).length > most) return false;
  const left = [4, 4, 4, 4]; let ways = 0; (function go(k) { if (ways > 1) return; if (k === 16) { ways++; return; } for (const g of can[k]) if (left[g]) { left[g]--; go(k + 1); left[g]++; } })(0); return ways === 1;
}
const MIX = [[1, 1, 1, 2], [1, 1, 2, 2], [1, 2, 2, 3], [1, 2, 3, 4], [2, 3, 3, 4], [2, 3, 4, 4]];
function deal(rng, hard) {
  read(); const want = MIX[Math.min(5, Math.floor(hard * 6))];
  for (;;) {
    const f = []; for (const g of want) { let i; do i = rng.pick(GRADE[g]); while (f.includes(i)); f.push(i); }
    let bait = null;                                               // now and then a word that two of the families would take, and only one can have
    if (rng.chance(.25 + .5 * hard)) { const a = rng.int(4), w = rng.pick(FAM[f[a]].w), o = FITS.get(w).filter(i => !f.includes(i) && FAM[i].g <= want[3]); if (o.length) { f[(a + 1 + rng.int(3)) % 4] = rng.pick(o); bait = [a, w]; } }
    const all = [], seen = new Set();
    f.forEach((i, g) => { let l = rng.shuffle(FAM[i].w.map((_, k) => k)); if (bait && bait[0] === g) { const b = FAM[i].w.indexOf(bait[1]); l = [b, ...l.filter(k => k !== b)]; } let n = 0; for (const k of l) if (n < 4 && !seen.has(FAM[i].w[k])) { seen.add(FAM[i].w[k]); all.push([g, k]); n++; } });
    if (all.length < 16 || !single(all.map(([g, k]) => FAM[f[g]].w[k]), f, Math.min(3, 1 + Math.floor(hard * 3)))) continue;
    const q = rng.shuffle(all);
    // f: the four families, k and w: of which family stone t is, and which of its words; o: the stone on each place, row by row; sel: the stones that are lifted; tie: two stones of a family
    // that are tied, as bits; done: the families found, from the top; bad of max mistakes; tried: the fours that were wrong, as bits
    const s = { f, k: q.map(x => x[0]), w: q.map(x => x[1]), o: q.map((_, t) => t), sel: [], tie: [0, 0, 0, 0], done: [], bad: 0, max: 4, tried: [], no: 0, wait: 0 };
    if (hard < .12) home(s, 3); return s;      // the very first ones have a family at home already
  }
}

/* ---------- places ---------- */
const P = 236, Q = 219, S = 211, X0 = 28, Y0 = 34, LAMP = 944, K = S / 1000;      // stage/models-d.js cuts the tray from the same numbers
const mid = p => [X0 + (p % 4 + .5) * P, Y0 + (p >> 2) * Q + S / 2], lampX = i => 500 + (i - 1.5) * 84;
const at = (s, t) => s.o.indexOf(t), of = (s, g) => s.o.filter(t => s.k[t] === g), bits = l => l.reduce((m, t) => m | 1 << t, 0), found = (s, t) => s.done.includes(s.k[t]);
/** Who is tied to this stone, itself included. */
const bound = (s, t) => (s.tie[s.k[t]] >> t & 1 ? of(s, s.k[t]).filter(u => s.tie[s.k[t]] >> u & 1) : [t]);
/** Tie a stone to one of its kin, which comes to lie beside it. Ties lie on places 0 and 1 or 2 and 3 of a row, so that there is always room for another. */
function tie(s, a) {
  const p = at(s, a) ^ 1, g = s.k[a], b = of(s, g).filter(u => u !== a).sort((x, y) => near(s, x, a) - near(s, y, a))[0], from = at(s, b);
  s.o[from] = s.o[p]; s.o[p] = b; s.tie[g] = 1 << a | 1 << b; return b;
}
const near = (s, x, a) => { const [u, v] = mid(at(s, x)), [p, q] = mid(at(s, a)); return Math.hypot(u - p, v - q); };
/** A family is found: it goes to the topmost row that is free, and whoever lay there takes the places it left. Tied stones stay together. */
function home(s, g) {
  const r = s.done.length * 4, four = of(s, g).sort((a, b) => at(s, a) % 4 - at(s, b) % 4), o = s.o, out = [];
  for (let p = 0; p < 16; p++) { if (p >= r && p < r + 4) { if (s.k[o[p]] !== g) out.push(o[p]); } else if (s.k[o[p]] === g) o[p] = -1; }
  const pairs = [], single = []; for (const t of out) { const b = bound(s, t); if (b.length > 1) { if (b[0] === t) pairs.push(b); } else single.push(t); }
  for (const b of pairs) { let h = -1, few = 9; for (let q = r + 4; q < 16; q += 2) { const n = (o[q] >= 0) + (o[q + 1] >= 0); if (n < 2 && n < few) { few = n; h = q; } } for (let i = 0; i < 2; i++) { if (o[h + i] >= 0) single.push(o[h + i]); o[h + i] = b[i]; } }
  for (let p = r + 4; p < 16; p++) if (o[p] < 0) o[p] = single.shift();
  four.forEach((t, i) => { o[r + i] = t; }); s.done.push(g); s.tie[g] = 0; s.sel = s.sel.filter(t => s.k[t] !== g);
}
const last = s => [0, 1, 2, 3].find(g => !s.done.includes(g));

/* ---------- a win inside ---------- */
/** What it does. tie: this stone is tied to one of its kin. all: a family that has a tie is found. lamp: a stone that is at home lights a lamp again. */
function gift(s, t) {
  const g = s.k[t], open = [0, 1, 2, 3].filter(x => !s.done.includes(x)), all = x => ({ do: 'all', g: x, end: open.length < 3 });
  if (!s.done.includes(g)) return s.tie[g] ? all(g) : { do: 'tie', t, own: true };
  if (s.bad) return { do: 'lamp' }; const x = open.find(h => !s.tie[h]); return x === undefined ? all(open[0]) : { do: 'tie', t: of(s, x)[0] };
}

/* ---------- looks ---------- */
const MINE = [M.lapis, M.carnelian, M.malachite, M.amethyst], SOFT = [M.shell, M.jasper, M.slate, M.rose, M.turquoise, M.gold, M.shell];
const HIGH = 235, LOW = 180, BED = .22, UP = 180, GO = 460, JUDGE = 420;      // how high a stone stands, and at home; how far it is lifted; ms of the way home, and how long the four are held up before they are judged
const looks = new Map();
function look(pal) {
  let o = looks.get(pal.tint); if (o) return o; const stone = mix(pal.tint, M.shell, pal.dark ? .1 : .04);
  looks.set(pal.tint, o = { plate: mix(pal.bg, pal.tint, .4), bed: mix(pal.bg, pal.tint, .2), stone: Array.from({ length: 16 }, (_, i) => shade(mix(stone, SOFT[i * 5 % 7], .16), ((i * 7 % 5) - 2) * .012)), card: mix(M.shell, pal.tint, .06), ink: shade(M.bitumen, .02), night: mix(M.bitumen, pal.tint, .16), rope: mix(M.carnelian, M.jasper, .3), peg: mix(M.jasper, M.bitumen, .5) });
  return o;
}
/** The letters of a name that stand on column c of its row. Each letter belongs to a stone, and rises with it. */
function title(g, str, c) {
  g.font = '800 1000px x'; const w = [...str].map(q => (q === ' ' ? .3 : g.measureText(q).width / 1000)), all = w.reduce((a, b) => a + b), n = Math.min(88, 880 / all); let x = 500 - all * n / 2;
  [...str].forEach((q, i) => { const m = x + w[i] * n / 2; x += w[i] * n; if (q !== ' ' && clamp(Math.floor((m - X0) / P), 0, 3) === c) text(g, q, (m - mid(c)[0]) / K + 500, 298, n / K, M.gold, { weight: 800 }); });
}
const size = w => (w.length < 6 ? 350 : w.length < 7 ? 335 : w.length < 8 ? 310 : 288);
const arrived = (s, t, v, now) => !v.trek || v.calm || now >= v.trek.t + GO || !v.trek.home.includes(t);
/** How far this stone is lifted now, in its own thousandths. */
function lifted(s, t, v, now) {
  const on = s.sel.includes(t), q = v.at && v.at[t] !== undefined && !v.calm ? now - v.at[t] : 1e9; let h = on ? UP * easeOut(clamp(q / 150)) : UP * (1 - easeOut(clamp(q / 170)));
  if (v.bad && !v.calm && v.bad.l.includes(t)) { const k = now - v.bad.t; if (k < 560) h = Math.max(h, UP * (1 - settle((k - 330) / 230))); }
  if (v.trek && !v.calm && now < v.trek.t + GO + 200) { const k = (now - v.trek.t) / GO; if (v.trek.home.includes(t)) h = k < 1 ? lerp(UP, 60, k * k) + 260 * Math.sin(Math.PI * clamp(k)) : 60 * (1 - settle((k - 1) * GO / 200)); }
  return h;
}

export default {
  id: 'kin', name: 'Kin', age: 'Britain, 2008', tween: GO,
  rule: 'Sixteen words, four families of four. Tap four that belong together; four mistakes and the board is lost.',
  boonRule: 'Win inside a word and it is tied to one of its kin. If its family has a tie already, the whole family is found.',
  relief: { inset: .82, tile: 200, over: 20, overAt: 60 },

  init(rng, { hard }) { return deal(rng, hard); },
  near(rng, { hard }) { const s = deal(rng, hard), g = [...s.done, ...rng.shuffle([0, 1, 2, 3].filter(i => !s.done.includes(i)))]; if (!s.done.length) home(s, g[0]); home(s, g[1]); const l = of(s, g[2]); tie(s, l[0]); return { s, home: 't' + of(s, g[2]).find(t => !(s.tie[g[2]] >> t & 1)) }; },

  live: (s, v, now) => now < v.till,
  slots(s, pal, v, now) {
    const L = look(pal), o = [];
    s.o.forEach((t, p) => {
      const g = s.k[t], home = s.done.includes(g), b = s.tie[g] >> t & 1; let [x, y] = mid(p); if (b) x += p & 1 ? -3 : 3;
      const k = v.bad && !v.calm && v.bad.l.includes(t) ? now - v.bad.t : v.no && !v.calm && s.no && v.no.l.includes(t) ? now - v.no.t : 1e9; if (k >= 0 && k < 380) x += 9 * Math.sin(k / 26) * (1 - k / 380);
      o.push({ id: 't' + t, x: x - S / 2, y: y - S / 2, s: S, tint: home ? MINE[s.done.indexOf(g)] : L.stone[t], dim: home ? .13 : .8, t, p, home, label: 'the word ' + word(s, t) });
    });
    return o;
  },

  base(g, s, pal, v, now) {
    const L = look(pal);
    if (g.carve) {
      g.fillStyle = pal.bg; g.at(-60, 54); g.fillRect(3, 3, 994, 994); g.solid(made('kin tray'), { z: 0, color: L.plate, rim: L.rope }); g.solid('frame 24', { z: 0, color: pal.bg, rim: pal.tint }); g.at();
    } else {
      tray(g, pal); g.fillStyle = L.bed; for (let r = 0; r < 4; r++) { rr(g, X0 - 3, Y0 + r * Q - 3, P * 4 + 6, S + 6, 16); g.fill(); }
      if (fine(g, 30)) for (const x of [70, 700]) for (const k of [0, 1]) line(g, Array.from({ length: 24 }, (_, i) => [x + i * 10, LAMP + 9 * Math.sin(i * .8 + k * Math.PI)]), 7, k ? L.rope : mix(L.rope, M.shell, .3));
    }
    for (let i = 0; i < s.max; i++) {                                 // the lamps: a mistake puts one out
      const x = lampX(i), out = s.max - i <= s.bad, q = v.bad && !v.calm && s.max - i === s.bad ? clamp((now - v.bad.t) / 480) : 1, f = out ? 1 - q : 1;
      if (g.carve) { g.solid(made('kin lamp'), { x, y: LAMP, s: 64, z: 20, color: L.peg }); if (f > .02) g.solid('flame', { x, y: LAMP + 4, z: 32, s: 78 * (.3 + .7 * f), glow: 0 }); continue; }
      disc(g, x, LAMP + 3, 27, mix(L.peg, M.bitumen, .3)); disc(g, x, LAMP, 25, L.peg); disc(g, x, LAMP, 17, M.bitumen);
      if (f > .02) { g.fillStyle = M.jasper; g.beginPath(); g.moveTo(x, LAMP - 36 * f); g.bezierCurveTo(x + 6, LAMP - 18, x + 17, LAMP - 6, x + 12, LAMP + 6); g.bezierCurveTo(x + 8, LAMP + 14, x - 8, LAMP + 14, x - 12, LAMP + 6); g.bezierCurveTo(x - 17, LAMP - 6, x - 4, LAMP - 18, x, LAMP - 36 * f); g.fill(); disc(g, x, LAMP + 2, 6.5, M.shell); }
    }
  },
  /** At home a stone is one piece with its neighbours. */
  joined: (s, slot, v, now) => slot.home && arrived(s, slot.t, v, now),
  cell(g, s, slot, pal, v, now) {
    const flash = slot.home && v.trek && !v.calm && v.trek.home.includes(slot.t) ? .5 * clamp(1 - (now - v.trek.t) / (GO + 300)) : 0, one = this.joined(s, slot, v, now);
    if (g.carve) {
      const z = lifted(s, slot.t, v, now), h = slot.home ? lerp(HIGH, LOW, slot.home && v.trek && v.trek.home.includes(slot.t) && !v.calm ? clamp((now - v.trek.t) / GO) : 1) : HIGH;
      g.solid(one ? made('kin row ' + 'lmmr'[slot.p % 4]) : 'kin stone', { z, kz: h / 1000, color: slot.tint, glow: flash }); g.top = z + h * BED + 5; g.brim = z + h; return;
    }
    const c = slot.p % 4, up = lifted(s, slot.t, v, now) / UP * 34;
    if (one) { g.fillStyle = slot.tint; rr(g, -60, 0, 1120, 1000, [c ? 0 : 60, c < 3 ? 0 : 60, c < 3 ? 0 : 60, c ? 0 : 60]); g.fill(); return; }
    if (up > 1) { g.fillStyle = mix(pal.bg, M.bitumen, .5); rr(g, -38, 10, 1076, 1000 + up * .6, 60); g.fill(); }
    tile(g, -38, -up, 1076, 1000, slot.tint, slot.t + 1, 60);
  },
  face(g, s, slot, pal, v, now) {
    const L = look(pal), w = word(s, slot.t), on = !slot.home && (s.sel.includes(slot.t) || v.bad && !v.calm && v.bad.l.includes(slot.t) && now - v.bad.t < 330), one = this.joined(s, slot, v, now), deep = shade(slot.tint, -.09), n = size(w);
    const card = slot.home ? deep : on ? L.night : L.card, ink = slot.home || on ? M.shell : L.ink;
    if (g.carve) {
      const z = g.zh ? 0 : lifted(s, slot.t, v, now), h = slot.home ? lerp(HIGH, LOW, v.trek && v.trek.home.includes(slot.t) && !v.calm ? clamp((now - v.trek.t) / GO) : 1) : HIGH;
      if (one) { for (const [y, color] of [[734, card], [306, mix(slot.tint, M.bitumen, .72)]]) g.solid(made('kin band'), { y, z: z + h + 28, color }); g.at(z + h + 64, 24); this.crown(g, s, slot.p, v, now, z + h + 64); } else { g.solid('kin plaque', { y: 745, z: z + h - 2, color: card, rim: on ? L.rope : mix(slot.tint, M.bitumen, .4), glow: on ? .06 : 0 }); g.at(z + h + 62, 30); }
      text(g, w, 500, one ? 738 : 748, n, ink, { weight: 800, max: one ? 1010 : 940 }); g.at(); return;
    }
    const up = lifted(s, slot.t, v, now) / UP * 34;
    if (one) { g.fillStyle = mix(slot.tint, M.bitumen, .72); g.fillRect(-60, 108, 1120, 380); g.fillStyle = slot.tint; g.fillRect(0, 930, 1000, 60); g.fillStyle = card; g.fillRect(-60, 560, 1120, 380); text(g, w, 500, 750, n, ink, { weight: 800, max: 1010 }); return; }
    fade(g, .3, () => { g.fillStyle = slot.tint; g.fillRect(30, 30 - up, 940, 500); }); if (up > 1) { g.fillStyle = mix(pal.bg, M.bitumen, .5); g.fillRect(0, 940, 1000, 62); } g.fillStyle = slot.tint; rr(g, -36, 900 - up, 1072, 98, [0, 0, 56, 56]); g.fill();
    g.fillStyle = shade(card, on ? -.05 : -.14); rr(g, -14, 550 - up, 1028, 412, 44); g.fill(); g.fillStyle = card; rr(g, -14, 540 - up, 1028, 402, 44); g.fill(); text(g, w, 500, 745 - up, n, ink, { weight: 800, max: 960 });
  },
  /** The name of a found family comes when its last stone lies: ms since then. */
  named: (s, r, v, now) => (v.trek && !v.calm && v.trek.g === s.done[r] ? now - v.trek.t - GO - 60 : 1e9),
  crown(g, s, p, v, now, z) {
    const r = p >> 2, t = this.named(s, r, v, now); if (t < 0) return;
    g.at(z + 280 * (1 - settle(t / 260)), 40); g.glow = .5 + .6 * clamp(1 - t / 900); title(g, name(s, s.done[r]), p % 4); g.glow = 0; g.at(z, 24);
  },
  over(g, s, pal, v, now) {
    const L = look(pal), z = (HIGH + 4) * K;
    if (!g.carve) s.done.forEach((f, r) => { if (this.named(s, r, v, now) >= 0) text(g, name(s, f), 500, Y0 + r * Q + S * .29, 88, M.gold, { weight: 800, max: 880 }); });
    s.tie.forEach(m => {                                                // the cords
      if (!m || v.trek && !v.calm && now < v.trek.t + GO) return; const p = s.o.findIndex(t => m >> t & 1), t = s.o[p], [, y] = mid(p), x = X0 + (p % 4 + 1) * P, k = v.trek && !v.calm && v.trek.tied === m ? settle((now - v.trek.t - GO) / 260) : 1, up = lifted(s, t, v, now) * K;
      if (g.carve) { g.solid(made('kin tie'), { x, y: y - 58, s: 150, z: z + up + 90 * (1 - k), color: L.rope, rim: L.peg }); return; }
      const w = y - 58 - up * .14; for (const e of [-1, 1]) { disc(g, x + e * 52, w, 13, L.peg); disc(g, x + e * 52, w, 6, M.bitumen); } for (const q of [0, 1]) line(g, Array.from({ length: 13 }, (_, i) => [x - 48 + i * 8, w + 11 * Math.sin(i / 12 * Math.PI * 3 + q * Math.PI)]), 9, q ? L.rope : mix(L.rope, M.shell, .28)); disc(g, x, w, 15, L.rope); disc(g, x, w, 8, mix(L.rope, M.shell, .28));
    });
  },

  /* ---------- the hand ---------- */
  till(ctx, ms) { ctx.v.till = Math.max(ctx.v.till || 0, ctx.now + ms); },
  touch(s, l, ctx) { const a = ctx.v.at ||= {}; for (const t of l) a[t] = ctx.now; this.till(ctx, 220); },
  /** It cannot be done, and this is why. */
  refuse(s, l, ctx, why) { s.no = s.no % 9 + 1; ctx.v.no = { t: ctx.now, l }; this.till(ctx, 420); ctx.sound('no'); ctx.say(why); return true; },
  /** Everything moves to its new place. */
  trek(s, ctx, o) { ctx.v.trek = { t: ctx.now, home: [], ...o }; ctx.v.bad = null; this.till(ctx, GO + 1000); },
  act(s, a, ctx) {
    if (s.wait || this.status(s) || a.type !== 'tap') return false; let t;
    if (a.slot) t = +a.slot.slice(1); else { const c = Math.floor((a.x - X0) / P), r = Math.floor((a.y - Y0) / Q); if (c < 0 || c > 3 || r < 0 || r > 3) return false; t = s.o[r * 4 + c]; }
    if (found(s, t)) { const g = s.k[t]; s.no = s.no % 9 + 1; ctx.v.no = null; ctx.say(this.told(s, g)); ctx.sound('tick'); return true; }
    const l = bound(s, t);
    if (s.sel.includes(t)) { s.sel = s.sel.filter(u => !l.includes(u)); this.touch(s, l, ctx); ctx.sound('tick'); return true; }
    if (s.sel.length === 4) return this.refuse(s, s.sel, ctx, 'Lay one of the four back first.');      // a wrong four stays in your hand: mostly only one of them is a stranger
    if (s.sel.length + l.length > 4) return this.refuse(s, l, ctx, `${and(l.map(u => word(s, u)))} go together, and there is room for one. Lay one back first.`);
    if (s.sel.length + l.length === 4 && s.tried.includes(bits([...s.sel, ...l]))) return this.refuse(s, [...s.sel, ...l], ctx, 'You have tried these four.');
    s.sel.push(...l); this.touch(s, l, ctx); ctx.sound('tick'); if (s.sel.length === 4) { s.wait = 1; this.till(ctx, JUDGE + 60); } return true;
  },
  told: (s, g) => `${spoken(name(s, g))}: ${and(of(s, g).map(t => word(s, t)))}.`,
  pending: s => [0, JUDGE, GO + 700, GO + 760, 760][s.wait],
  /** 1: the four are judged. 2: three families are found, and the last four have only each other. 3: the board is won. 4: it is lost. */
  step(s, ctx) {
    const was = s.wait; s.wait = 0; if (was === 2) { const g = last(s); home(s, g); this.trek(s, ctx, { g, home: of(s, g) }); ctx.sound('clear'); ctx.say(this.told(s, g)); s.wait = 3; return; } if (was !== 1) return;
    const l = s.sel, n = [0, 0, 0, 0]; for (const t of l) n[s.k[t]]++; const g = n.indexOf(Math.max(...n));
    if (n[g] === 4) { home(s, g); this.trek(s, ctx, { g, home: of(s, g) }); ctx.sound('clear'); ctx.say(this.told(s, g)); if (s.done.length === 3) s.wait = 2; return; }
    s.tried.push(bits(l)); s.bad++; if (s.bad >= s.max) s.sel = []; ctx.v.bad = { t: ctx.now, l }; ctx.v.at = {}; ctx.v.trek = null; this.till(ctx, 620); ctx.sound('no'); const left = s.max - s.bad;
    if (left) ctx.say(`${n[g] === 3 ? 'Three of these belong together.' : 'These are not one family.'} ${['', 'The last lamp burns', 'Two lamps burn', 'Three lamps burn'][left]}.`); else s.wait = 4;
  },
  status: s => (s.wait ? null : s.done.length > 3 ? 'won' : s.bad >= s.max ? 'lost' : null),

  /* ---------- between floors ---------- */
  boon(s, id, ctx) {
    for (let i = 0; s.wait && i < 4; i++) this.step(s, ctx); const over = this.status(s); if (over === 'won') return 'Every word is with its kin.';
    return over ? this.revive(s, id, ctx) : this.give(s, +id.slice(1), ctx);
  },
  give(s, t, ctx, back) {
    const q = gift(s, t);
    if (q.do === 'lamp') { s.bad--; return 'A lamp burns again.'; }
    if (q.do === 'tie') { const b = tie(s, q.t); s.sel = []; this.trek(s, ctx, { tied: s.tie[s.k[q.t]] }); return `${word(s, q.t)} and ${word(s, b)} are kin: they are tied together.`; }
    if (back && q.end) return ''; home(s, q.g); s.sel = []; const l = of(s, q.g), said = this.told(s, q.g); if (q.end) { const g = last(s); home(s, g); l.push(...of(s, g)); } this.trek(s, ctx, { g: q.g, home: l }); return said;
  },
  stake(s, id) {
    const t = +id.slice(1), q = gift(s, t);
    return q.do === 'lamp' ? 'a lamp burns again' : q.do === 'tie' ? (q.own ? `${word(s, t)} is tied to one of its kin` : 'two words that belong together are tied') : q.end ? 'the last two families are found' : q.g === s.k[t] ? `the whole family of ${word(s, t)} is found` : 'a whole family is found';
  },
  /** Of the last four, the one that belonged least. */
  wound(s) { const m = s.tried[s.tried.length - 1] || 1, l = s.o.filter(t => m >> t & 1), n = t => l.filter(u => s.k[u] === s.k[t]).length; return 't' + l.sort((a, b) => n(a) - n(b))[0]; },
  /** Three mistakes were never made, and the odd one out finds its kin. */
  revive(s, id, ctx) { s.wait = 0; s.sel = []; s.bad = Math.max(0, s.bad - 3); ctx.v.bad = null; const t = +id.slice(1); return `Three lamps burn again. ${found(s, t) ? '' : this.give(s, t, ctx, true)}`.trim(); },
  /** It knows the families, and begins with the one that is easiest to see. */
  auto(s) {
    if (s.wait) return null; const tap = t => ({ type: 'tap', slot: 't' + t }), open = [0, 1, 2, 3].filter(g => !s.done.includes(g)), n = g => s.sel.filter(t => s.k[t] === g).length;
    const g = open.sort((a, b) => n(b) - n(a) || !!s.tie[b] - !!s.tie[a] || (read(), FAM[s.f[a]].g - FAM[s.f[b]].g))[0], odd = s.sel.find(t => s.k[t] !== g); if (odd !== undefined) return tap(odd); return tap(of(s, g).find(t => !s.sel.includes(t)));
  },
  sign(g, c, gap) {
    g.fillStyle = c; for (const [x, y] of [[150, 170], [530, 170], [150, 550], [530, 550]]) { rr(g, x, y, 320, 300, 50); g.fill(); }
    if (g.zh) g.at(g.zh[0], g.zh[1] + 8); line(g, [[310, 320], [690, 320]], 74, gap); line(g, [[310, 320], [690, 320]], 1, gap); disc(g, 310, 320, 70, gap); disc(g, 690, 320, 70, gap);
  },
};
