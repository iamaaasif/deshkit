<?php

/**
 * An upazila field that follows the district in the WooCommerce checkout.
 *
 * WooCommerce has the 64 districts under their ISO 3166-2 codes, such as BD-08 for Cumilla. Deshkit knows the same codes,
 * so the two lists fit together.
 *
 * This is for the classic checkout, the shortcode [woocommerce_checkout]. In the block checkout the choices of one field
 * cannot depend on another field, so use a text field there.
 *
 * To try it: run "composer require deshkit/deshkit" next to this file and load the file from a small plugin.
 */

declare(strict_types=1);

use Deshkit\Deshkit;

if (is_file(__DIR__.'/vendor/autoload.php')) {
    require_once __DIR__.'/vendor/autoload.php';
}

/** @return array<string, array<string, string>> for each district code, the names by Deshkit id */
function deshkit_upazilas(): array
{
    static $lists = [];
    if ($lists === []) {
        foreach (Deshkit::listPlaces('district') as $district) {
            foreach (Deshkit::children($district->id) as $place) {
                $lists[$district->isoCode][$place->id] = $place->nameEn;
            }
        }
    }

    return $lists;
}

add_filter('woocommerce_checkout_fields', function (array $fields): array {
    $state = (string) WC()->customer?->get_billing_state();
    $fields['billing']['billing_upazila'] = [
        'type' => 'select',
        'label' => __('Upazila or city', 'deshkit'),
        'options' => ['' => '—'] + (deshkit_upazilas()[$state] ?? []),
        'class' => ['form-row-wide'],
        'required' => false, // checked below, because only addresses in Bangladesh have one
        'priority' => 85, // right after the district, which has 80
    ];

    return $fields;
});

add_action('woocommerce_after_checkout_form', function (): void {
    $lists = wp_json_encode(deshkit_upazilas(), JSON_HEX_TAG | JSON_HEX_AMP);
    echo <<<HTML
        <script>
        jQuery(function ($) {
          const lists = {$lists};
          function fill() {
            const field = $('#billing_upazila');
            const places = $('#billing_country').val() === 'BD' ? lists[$('#billing_state').val()] || {} : {};
            const before = field.val();
            field.find('option:not(:first)').remove();
            for (const [id, name] of Object.entries(places)) field.append(new Option(name, id));
            field.val(before in places ? before : '');
            $('#billing_upazila_field').toggle($('#billing_country').val() === 'BD');
          }
          $(document.body).on('change', '#billing_country, #billing_state', fill);
          fill();
        });
        </script>
        HTML;
});

// The browser may send anything, so check that the upazila is in the district.
add_action('woocommerce_after_checkout_validation', function (array $data, $errors): void {
    if (($data['billing_country'] ?? '') !== 'BD') {
        return;
    }
    if (!isset(deshkit_upazilas()[$data['billing_state'] ?? ''][$data['billing_upazila'] ?? ''])) {
        $errors->add('billing_upazila', __('Please choose your upazila or city.', 'deshkit'));
    }
}, 10, 2);

// WooCommerce saves the field with the order as _billing_upazila. Show its name to the shop.
add_action('woocommerce_admin_order_data_after_billing_address', function ($order): void {
    $id = $order->get_meta('_billing_upazila');
    if (is_string($id) && $id !== '') {
        echo '<p>'.esc_html(__('Upazila or city', 'deshkit').': '.Deshkit::getPlace($id)->nameEn).'</p>';
    }
});
