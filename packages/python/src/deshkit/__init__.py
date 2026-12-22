"""Bangladesh reference data and helpers."""

from .bank import Bank, BankType, banks
from .calendar import BanglaDate, DateInput, Era, from_bangla_date, to_bangla_date
from .errors import DeshkitError, ErrorKind
from .geo import (
    Alias,
    Level,
    NearestPlace,
    Place,
    PlaceMatch,
    children,
    get_place,
    list_places,
    nearest_place,
    parents,
    search_places,
)
from .holiday import (
    Holiday,
    HolidayCategory,
    OfficeKind,
    add_working_days,
    holiday_years,
    holidays,
    is_holiday,
    is_working_day,
    next_working_day,
)
from .meta import DATA_LICENSE, DATA_VERSION, attribution
from .names import Season, format_bangla_date, season
from .numbers import NumberInput, format_money, format_number, parse_number
from .phone import AreaCode, MobilePrefix, PhoneResult, area_codes, format_phone, mobile_prefixes, parse_phone
from .plain import to_plain
from .postal import PostcodeResult, PostOffice, PostOfficeMatch, lookup_postcode, search_post_offices
from .text import is_bangla, normalize_bangla, search_key, to_bangla_digits, to_latin_digits
from .validate import (
    ValidationResult,
    validate_bin,
    validate_birth_registration,
    validate_etin,
    validate_nid,
    validate_postcode,
)
from .words import amount_to_words, number_to_words

__all__ = [
    "DATA_LICENSE",
    "DATA_VERSION",
    "Alias",
    "AreaCode",
    "BanglaDate",
    "Bank",
    "BankType",
    "DateInput",
    "DeshkitError",
    "Era",
    "ErrorKind",
    "Holiday",
    "HolidayCategory",
    "Level",
    "MobilePrefix",
    "NearestPlace",
    "NumberInput",
    "OfficeKind",
    "PhoneResult",
    "Place",
    "PlaceMatch",
    "PostOffice",
    "PostOfficeMatch",
    "PostcodeResult",
    "Season",
    "ValidationResult",
    "add_working_days",
    "amount_to_words",
    "area_codes",
    "attribution",
    "banks",
    "children",
    "format_bangla_date",
    "format_money",
    "format_number",
    "format_phone",
    "from_bangla_date",
    "get_place",
    "holiday_years",
    "holidays",
    "is_bangla",
    "is_holiday",
    "is_working_day",
    "list_places",
    "lookup_postcode",
    "mobile_prefixes",
    "nearest_place",
    "next_working_day",
    "normalize_bangla",
    "number_to_words",
    "parents",
    "parse_number",
    "parse_phone",
    "search_key",
    "search_places",
    "search_post_offices",
    "season",
    "to_bangla_date",
    "to_bangla_digits",
    "to_latin_digits",
    "to_plain",
    "validate_bin",
    "validate_birth_registration",
    "validate_etin",
    "validate_nid",
    "validate_postcode",
]
