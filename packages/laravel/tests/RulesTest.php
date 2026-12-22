<?php

declare(strict_types=1);

namespace Deshkit\Laravel\Tests;

use Illuminate\Support\Facades\Validator;
use PHPUnit\Framework\Attributes\DataProvider;

final class RulesTest extends TestCase
{
    /** @return iterable<array{string, mixed, bool}> */
    public static function values(): iterable
    {
        yield ['bd_phone', '01700-000000', true];
        yield ['bd_phone', '+880 1700 000000', true];
        yield ['bd_phone', '০১৭০০০০০০০০', true];
        yield ['bd_phone', '0170000000', false];
        yield ['bd_phone:mobile', '01700000000', true];
        yield ['bd_phone:mobile', '031000000', false];
        yield ['bd_phone:mobile,landline', '031000000', true];
        yield ['bd_nid', '1000000000', true];
        yield ['bd_nid', 1000000000, true];
        yield ['bd_nid', '100', false];
        yield ['bd_birth_registration', '20000000000000000', true];
        yield ['bd_birth_registration', '2000000000000000', false];
        yield ['bd_postcode', '1207', true];
        yield ['bd_postcode', 1207, true];
        yield ['bd_postcode', '9999', false];
        yield ['bd_bin', '000000000-0000', true];
        yield ['bd_bin', '1', false];
        yield ['bd_etin', '100000000000', true];
        yield ['bd_etin', 'abc', false];
        foreach (['bd_phone', 'bd_nid', 'bd_birth_registration', 'bd_postcode', 'bd_bin', 'bd_etin'] as $rule) {
            yield [$rule, ['01700000000'], false];
            yield [$rule, 1.5, false];
            yield [$rule, true, false];
            yield [$rule, "\0\xff", false];
        }
    }

    #[DataProvider('values')]
    public function test_rules(string $rule, mixed $value, bool $passes): void
    {
        self::assertSame($passes, Validator::make(['field' => $value], ['field' => $rule])->passes());
    }

    public function test_an_empty_field_is_left_to_required(): void
    {
        self::assertTrue(Validator::make(['field' => ''], ['field' => 'bd_phone'])->passes());
        self::assertFalse(Validator::make(['field' => ''], ['field' => 'required|bd_phone'])->passes());
    }

    public function test_messages_follow_the_language_of_the_app(): void
    {
        $message = static fn(): string => Validator::make(['home_phone' => '1'], ['home_phone' => 'bd_phone'])->errors()->first();
        self::assertSame('The home phone must be a valid Bangladeshi phone number.', $message());
        app()->setLocale('bn');
        self::assertSame('home phone অবশ্যই বাংলাদেশের একটি সঠিক ফোন নম্বর হতে হবে।', $message());
        app()->setLocale('fr');
        self::assertSame('The home phone must be a valid Bangladeshi phone number.', $message());
    }

    public function test_every_rule_has_a_message_in_both_languages(): void
    {
        foreach (['bd_phone', 'bd_nid', 'bd_birth_registration', 'bd_postcode', 'bd_bin', 'bd_etin'] as $rule) {
            foreach (['en', 'bn'] as $lang) {
                app()->setLocale($lang);
                $message = Validator::make(['x' => 'no'], ['x' => $rule])->errors()->first();
                self::assertStringNotContainsString('validation', $message);
                self::assertStringNotContainsString(':attribute', $message);
            }
        }
    }

    public function test_an_app_can_use_its_own_message(): void
    {
        $validator = Validator::make(['x' => '1'], ['x' => 'bd_phone'], ['x.bd_phone' => 'Check :attribute'], ['x' => 'your number']);
        self::assertSame('Check your number', $validator->errors()->first());
    }
}
