<?php

// Answer the cases in <dir>/cases.json with the PHP library.

declare(strict_types=1);

require __DIR__ . '/../../packages/php/vendor/autoload.php';

$folder = $argv[1];
$camel = static fn(string $s): string => lcfirst(str_replace('_', '', ucwords($s, '_')));
$results = [];
foreach (json_decode(file_get_contents("{$folder}/cases.json"), true, 64, JSON_THROW_ON_ERROR) as $case) {
    $args = [];
    foreach ($case['args'] as $name => $value) {
        $args[$camel($name)] = $value;
    }
    try {
        $results[] = ['ok' => Deshkit\Deshkit::{$camel($case['fn'])}(...$args)];
    } catch (Deshkit\DeshkitException $e) {
        $results[] = ['error' => $e->kind];
    }
}
file_put_contents("{$folder}/php.json", json_encode($results, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE));
