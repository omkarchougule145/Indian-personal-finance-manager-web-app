"""Indian-style number formatting (lakh/crore grouping), used server-side for
report exports (PDF/Excel). The frontend has its own JS equivalent for the UI."""


def format_inr(amount: float) -> str:
    """Format a number using the Indian digit grouping system, e.g. 1234567.89 -> '12,34,567.89'"""
    if amount is None:
        amount = 0
    negative = amount < 0
    amount = abs(amount)
    whole = int(amount)
    decimal = round((amount - whole) * 100)
    s = str(whole)
    if len(s) <= 3:
        grouped = s
    else:
        last3 = s[-3:]
        rest = s[:-3]
        parts = []
        while len(rest) > 2:
            parts.insert(0, rest[-2:])
            rest = rest[:-2]
        if rest:
            parts.insert(0, rest)
        grouped = ",".join(parts) + "," + last3
    result = f"₹{grouped}.{decimal:02d}"
    return f"-{result}" if negative else result


def to_words_scale(amount: float) -> str:
    """Return a short human label like '12.3 L' or '1.2 Cr' for dashboard cards."""
    amount = abs(amount)
    if amount >= 1_00_00_000:
        return f"₹{amount / 1_00_00_000:.2f} Cr"
    if amount >= 1_00_000:
        return f"₹{amount / 1_00_000:.2f} L"
    if amount >= 1_000:
        return f"₹{amount / 1_000:.1f} K"
    return f"₹{amount:.0f}"
