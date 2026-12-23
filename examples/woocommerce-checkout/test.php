<?php

// Checks deshkit-upazila.php with stand-ins for the few WordPress and WooCommerce functions it calls.
// It has not been tried in a real shop.

declare(strict_types=1);

require '/repo/packages/php/vendor/autoload.php';

$hooks = [];
function add_filter(string $name, callable $f): void
{
    $GLOBALS['hooks'][$name] = $f;
}
function add_action(string $name, callable $f, int $priority = 10, int $count = 1): void
{
    $GLOBALS['hooks'][$name] = $f;
}
function __(string $text, string $domain): string
{
    return $text;
}
function esc_html(string $text): string
{
    return htmlspecialchars($text, ENT_QUOTES);
}
function wp_json_encode(mixed $value, int $flags = 0): string
{
    return json_encode($value, $flags | JSON_THROW_ON_ERROR);
}
function WC(): object
{
    return new class () {
        public ?object $customer;

        public function __construct()
        {
            $this->customer = new class () {
                public function get_billing_state(): string
                {
                    return 'BD-08';
                }
            };
        }
    };
}
function check(bool $ok, string $what): void
{
    if (!$ok) {
        fwrite(STDERR, "wrong: $what\n");
        exit(1);
    }
}
function errors(array $data): array
{
    $errors = new class () {
        public array $codes = [];

        public function add(string $code, string $message): void
        {
            $this->codes[] = $code;
        }
    };
    $GLOBALS['hooks']['woocommerce_after_checkout_validation']($data, $errors);

    return $errors->codes;
}

require __DIR__.'/deshkit-upazila.php';

$field = $hooks['woocommerce_checkout_fields'](['billing' => []])['billing']['billing_upazila'];
check($field['options']['up-20190040'] === 'Debidwar', 'the list has the upazilas of the district');
check(!isset($field['options']['up-30260072']), 'and no others');
check(count(deshkit_upazilas()) === 64, 'every district has a list');

$good = ['billing_country' => 'BD', 'billing_state' => 'BD-13', 'billing_upazila' => 'up-30260072'];
check(errors($good) === [], 'Savar is in Dhaka');
check(errors(['billing_state' => 'BD-08'] + $good) === ['billing_upazila'], 'Savar is not in Cumilla');
check(errors(['billing_upazila' => ''] + $good) === ['billing_upazila'], 'an empty choice');
check(errors(['billing_country' => 'IN', 'billing_upazila' => ''] + $good) === [], 'another country needs none');

ob_start();
$hooks['woocommerce_after_checkout_form']();
$script = (string) ob_get_clean();
check(preg_match('/const lists = (\{.*\});/', $script, $m) === 1, 'the script has the lists');
check(count((array) json_decode($m[1], true)) === 64, 'for every district');

ob_start();
$hooks['woocommerce_admin_order_data_after_billing_address'](new class () {
    public function get_meta(string $key): string
    {
        return $key === '_billing_upazila' ? 'up-30260072' : '';
    }
});
check(ob_get_clean() === '<p>Upazila or city: Savar</p>', 'the shop sees the name');
echo "the field, its script, its check and its name in the order are right\n";
