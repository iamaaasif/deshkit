# 0002: Oldest supported versions

2026-12-22 · accepted

**Context.** The brief asked for Node 20, Python 3.10 and PHP 8.1 or newer.

**Decision.** Node 22, Python 3.11 and PHP 8.2.

**Alternatives.** Keeping the older floors would mean testing on runtimes that no longer get security fixes.

**Evidence.** endoflife.date, read 2026-12-22: Node 20 ended 2026-04-30, Python 3.10 ended 2026-10-01, PHP 8.1 ended
2025-12-31. PHP 8.2 ends 2026-12-31; it stays supported here because it is the first version with readonly classes and
many shared hosts still run it.
