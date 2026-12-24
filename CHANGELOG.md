# Changelog

What changed in the packages. They all have the same version, which follows [Semantic Versioning](https://semver.org). New data comes in
a minor version, and corrected data in a patch. What changed in the data itself is in [data/CHANGES.md](data/CHANGES.md).

## 1.0.0 (not released yet)

The first version.

- **Data `2026.12.0`:** divisions, districts, upazilas, city corporations and unions with names in Bangla and English, post
  offices with their postcodes, holidays from 2020 to 2027, banks, phone prefixes and area codes, the population in the 2022
  census, universities, railway stations and airports, and simplified boundaries.
- **Libraries** for JavaScript, Python and PHP with the same functions and the same results: places, postcodes, the Bangla
  calendar, holidays and working days, population, universities and stations, taka and number words, and the form of phone
  numbers, NID, birth registration, e-TIN, BIN and postcodes.
- **`deshkit/laravel`:** validation rules in English and Bangla, Blade directives, and tables of places and post offices.
- **`@deshkit/boundaries`:** maps as GeoJSON and TopoJSON, and the upazila at a point.
- **A command line program**, in the npm and the Python package.
- **An API** as static files, or as a server with an OpenAPI document and a Docker image.
- **`@deshkit/mcp`:** a server that gives AI assistants the same data, over stdio and HTTP.
