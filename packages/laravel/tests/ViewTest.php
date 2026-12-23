<?php

declare(strict_types=1);

namespace Deshkit\Laravel\Tests;

use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Blade;

final class ViewTest extends TestCase
{
    public function test_directives(): void
    {
        self::assertSame('৳1,50,000.00', Blade::render('@taka($n)', ['n' => 150000]));
        self::assertSame('Tk 1,50,000.00', Blade::render("@taka(\$n, 'tk')", ['n' => '150000']));
        self::assertSame('১ পৌষ ১৪৩৩', Blade::render('@banglaDate($d)', ['d' => Carbon::parse('2026-12-16')]));
        self::assertSame('Wednesday, 1 Poush 1433', Blade::render("@banglaDate('2026-12-16', 'en', weekday: true)"));
        self::assertSame('Road ২৭', Blade::render('@banglaDigits($v)', ['v' => 'Road 27']));
    }

    public function test_directives_escape_their_text(): void
    {
        self::assertSame('&lt;b&gt;১&lt;/b&gt;', Blade::render('@banglaDigits($v)', ['v' => '<b>1</b>']));
    }

    public function test_taka_follows_the_language_of_the_app(): void
    {
        self::assertSame('Taka Five Hundred Only', taka(500, 'words'));
        app()->setLocale('bn');
        self::assertSame('৳১,৫০,০০০.০০', taka(150000));
        self::assertSame('৳1,50,000.00', taka(150000, lang: 'en'));
        self::assertSame('পাঁচশত টাকা মাত্র', taka(500, 'words'));
        app()->setLocale('bn_BD');
        self::assertSame('৳১.০০', taka(1));
        app()->setLocale('bnt');
        self::assertSame('৳1.00', taka(1));
    }
}
