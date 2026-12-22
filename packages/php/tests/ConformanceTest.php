<?php

declare(strict_types=1);

namespace Deshkit\Tests;

use Deshkit\Deshkit;
use Deshkit\DeshkitException;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/** Runs every shared vector in conformance/vectors against the PHP library. */
final class ConformanceTest extends TestCase
{
    /** @return iterable<string, array{array<string, mixed>}> */
    public static function vectors(): iterable
    {
        $files = glob(__DIR__ . '/../../../conformance/vectors/*.json') ?: [];
        if ($files === []) {
            throw new \RuntimeException('no vectors found');
        }
        foreach ($files as $file) {
            $data = json_decode((string) file_get_contents($file), true, 64, JSON_THROW_ON_ERROR);
            foreach ($data['cases'] as $case) {
                yield basename($file, '.json') . ':' . $case['id'] => [$case];
            }
        }
    }

    /** @param array<string, mixed> $case */
    #[DataProvider('vectors')]
    public function testVector(array $case): void
    {
        $camel = static fn(string $s): string => lcfirst(str_replace('_', '', ucwords($s, '_')));
        $name = $camel($case['fn']);
        self::assertTrue(method_exists(Deshkit::class, $name), "no such function {$case['fn']}");
        $args = [];
        foreach ($case['args'] as $key => $value) {
            $args[$camel($key)] = $value;
        }
        if (isset($case['error'])) {
            try {
                Deshkit::$name(...$args);
                self::fail("expected error {$case['error']}");
            } catch (DeshkitException $e) {
                self::assertSame($case['error'], $e->kind);
            }
            return;
        }
        $actual = json_decode((string) json_encode(Deshkit::$name(...$args), JSON_THROW_ON_ERROR), true);
        self::assertTrue(
            self::agrees($case['expect'], $actual, $camel),
            'expected ' . json_encode($case['expect']) . ', got ' . json_encode($actual),
        );
    }

    private static function agrees(mixed $expected, mixed $actual, callable $camel): bool
    {
        if (!is_array($expected)) {
            return $expected === $actual || (is_int($expected) && is_float($actual) && (float) $expected === $actual);
        }
        if (!is_array($actual) || (array_is_list($expected) && count($expected) !== count($actual))) {
            return false;
        }
        foreach ($expected as $key => $value) {
            $key = is_string($key) ? $camel($key) : $key;
            if (!array_key_exists($key, $actual) || !self::agrees($value, $actual[$key], $camel)) {
                return false;
            }
        }
        return true;
    }
}
