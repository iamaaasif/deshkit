<?php

declare(strict_types=1);

namespace Deshkit\Tests;

use Deshkit\Deshkit;
use Deshkit\DeshkitException;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/** What the shared vectors cannot say: PHP types, and rules that hold for any input. */
final class LibraryTest extends TestCase
{
    public function testEveryDayFrom1900To2200ComesBack(): void
    {
        $last = [0, 0, 0];
        $end = new \DateTimeImmutable('2200-12-31');
        for ($day = new \DateTimeImmutable('1900-01-01'); $day <= $end; $day = $day->modify('+1 day')) {
            $bangla = Deshkit::toBanglaDate($day);
            $now = [$bangla->year, $bangla->month, $bangla->day];
            if ($now <= $last || Deshkit::fromBanglaDate(...$now) !== $day->format('Y-m-d')) {
                self::fail($day->format('Y-m-d'));
            }
            $last = $now;
        }
        self::assertSame(1607, $last[0]);
    }

    #[DataProvider('zones')]
    public function testADateObjectKeepsItsOwnCalendarDate(string $zone): void
    {
        foreach (['00:01', '23:59'] as $time) {
            $moment = new \DateTimeImmutable("2026-12-16 {$time}", new \DateTimeZone($zone));
            self::assertSame('1 Poush 1433', Deshkit::formatBanglaDate($moment, 'en'));
            self::assertTrue(Deshkit::isHoliday($moment));
        }
    }

    /** @return iterable<string, array{string}> */
    public static function zones(): iterable
    {
        yield 'UTC' => ['UTC'];
        yield 'Dhaka' => ['Asia/Dhaka'];
        yield 'New York' => ['America/New_York'];
    }

    public function testNumbersComeBack(): void
    {
        mt_srand(1);
        for ($i = 0; $i < 3000; ++$i) {
            $n = $i % 2 === 0 ? mt_rand(-2_000_000_000, 2_000_000_000) : (mt_rand() - 1e9) / 10 ** mt_rand(0, 9);
            $digits = $i % 3 === 0 ? 'bangla' : 'latin';
            self::assertEquals($n, Deshkit::parseNumber(Deshkit::formatNumber($n, digits: $digits)));
        }
        self::assertSame(5, Deshkit::parseNumber('5.00'));
        self::assertSame(5.5, Deshkit::parseNumber('5.5'));
    }

    public function testNumbersDoNotDependOnThePrecisionSetting(): void
    {
        $old = ini_set('precision', '4');
        self::assertSame('12,34,567.891', Deshkit::formatNumber(1234567.891));
        ini_set('precision', (string) $old);
    }

    public function testWhatIsNotANumber(): void
    {
        foreach ([NAN, INF, -INF] as $bad) {
            try {
                Deshkit::formatNumber($bad);
                self::fail('nothing thrown');
            } catch (DeshkitException $e) {
                self::assertSame('invalid_number', $e->kind);
            }
        }
    }

    public function testChecksNeverThrow(): void
    {
        mt_srand(2);
        for ($i = 0; $i < 3000; ++$i) {
            // Random bytes: most are not valid UTF-8.
            $text = $i % 2 === 0 ? random_bytes(mt_rand(1, 20)) : (string) mt_rand();
            foreach (['validateNid', 'validateBirthRegistration', 'validateEtin', 'validateBin', 'validatePostcode', 'parsePhone'] as $check) {
                $result = Deshkit::$check($text);
                self::assertSame($result->valid, $result->reason === null);
            }
            Deshkit::normalizeBangla($text);
        }
        self::assertSame([], Deshkit::searchPlaces("\xff\xfe"));
    }

    public function testWhereTheDataIsFrom(): void
    {
        $version = trim((string) file_get_contents(__DIR__ . '/../../../data/VERSION'));
        self::assertSame($version, Deshkit::dataVersion());
        self::assertSame('CC-BY-4.0', Deshkit::dataLicense());
        self::assertStringContainsString('CC BY', Deshkit::attribution());
        self::assertCount(63, Deshkit::banks());
    }

    public function testEveryPlaceAsOldAsTheCensusHasAFigure(): void
    {
        $without = [];
        $people = 0;
        foreach (['division', 'district', 'upazila', 'city_corporation'] as $level) {
            foreach (Deshkit::listPlaces($level) as $place) {
                $found = Deshkit::population($place->id);
                if ($found === null) {
                    $without[] = $place->nameEn;
                } elseif ($level === 'district') {
                    $people += $found->population;
                }
            }
        }
        self::assertSame(['Ruhia', 'Bhulli'], $without);
        self::assertSame(165158616, $people);
        self::assertCount(175, Deshkit::universities());
        self::assertCount(510, Deshkit::railwayStations());
        self::assertCount(15, Deshkit::airports());
    }
}
