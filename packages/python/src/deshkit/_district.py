"""Reading the district that a filter names."""

from .errors import DeshkitError
from .geo import get_place


def read_district(id: str | None) -> str | None:
    """The id of the district, or None when there is no filter."""
    if id is None:
        return None
    place = get_place(id)
    if place.level != "district":
        raise DeshkitError("invalid_argument", "district_id must be a district")
    return place.id
