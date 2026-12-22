# 0009: Bangla number words

2026-12-22 · accepted, waiting for a native reader

**Context.** The Bangla words for 0 to 99 are all irregular, so they must come from a table, and several have more than
one accepted spelling.

**Decision.** The table is Unicode CLDR 49's, with one change: 20 is বিশ, not কুড়ি. The `formal` style, for cheques and
the default, writes শত and লক্ষ (একশত, এক লক্ষ). The `common` style writes শো and লাখ, as CLDR does. Large amounts repeat
কোটি (এক লক্ষ কোটি) instead of CLDR's আরব and খরব, which are not used in Bangladesh.

**Alternatives.** A table typed from memory would have no source to check against.

**Evidence.** The 20-taka note reads বিশ টাকা (numista.com/206133). A native reader should look at 53 (তিপান্ন), 56
(ছাপান্ন), 79 (উনআশি) and 88 (অষ্টআশি), where other spellings are common.
