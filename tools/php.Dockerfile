# PHP with what the tests need beyond the official image: coverage and MySQL.
# docker build -t deshkit-php:8.2 --build-arg PHP=8.2 -f tools/php.Dockerfile tools
ARG PHP=8.2
FROM php:${PHP}-cli
RUN docker-php-ext-install pdo_mysql && pecl install pcov && docker-php-ext-enable pcov
