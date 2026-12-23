<?php

declare(strict_types=1);

namespace Deshkit\Laravel\Tests;

use Deshkit\Laravel\DeshkitSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Route;

/** The example in examples/laravel-address. It is only there in the main repository. */
final class ExampleTest extends TestCase
{
    use RefreshDatabase;

    private const EXAMPLE = __DIR__ . '/../../../examples/laravel-address';

    protected function defineDatabaseMigrations(): void
    {
        $this->loadMigrationsFrom(__DIR__ . '/../database/migrations');
    }

    protected function defineEnvironment($app): void
    {
        parent::defineEnvironment($app);
        $app['config']->set('app.key', str_repeat('x', 32)); // for the session
    }

    protected function setUp(): void
    {
        if (!is_dir(self::EXAMPLE)) {
            self::markTestSkipped('examples/ is not here');
        }
        parent::setUp();
        require_once self::EXAMPLE . '/AddressController.php';
        app('view')->addLocation(self::EXAMPLE);
        Route::middleware('web')->group(self::EXAMPLE . '/routes.php');
        $this->seed(DeshkitSeeder::class);
    }

    public function test_the_form_has_every_district(): void
    {
        $html = (string) $this->get('/address')->assertOk()->assertSee('Cumilla · কুমিল্লা')->getContent();
        self::assertSame(64, preg_match_all('/<option value="ds-/', $html));
        self::assertSame(0, preg_match_all('/<option value="up-/', $html));
    }

    public function test_the_second_list_has_what_is_in_the_district(): void
    {
        $places = $this->getJson('/districts/ds-3026/upazilas')->assertOk()->json();
        self::assertContains('up-30260072', array_column($places, 'id'));
        self::assertContains('Dhaka North City Corporation', array_column($places, 'name_en'));
        $this->getJson('/districts/nothing/upazilas')->assertOk()->assertExactJson([]);
    }

    public function test_a_good_address_is_taken(): void
    {
        $this->post('/address', self::address())->assertSessionHasNoErrors()->assertSessionHas('saved');
    }

    public function test_an_upazila_of_another_district_is_refused(): void
    {
        $this->post('/address', ['district_id' => 'ds-2019'] + self::address())->assertSessionHasErrors(['upazila_id']);
        // The form then has the list of the district that was chosen.
        $this->get('/address')->assertSee('Debidwar')->assertDontSee('Savar');
    }

    public function test_mistakes_are_named(): void
    {
        $this->post('/address', ['phone' => '123', 'postcode' => '0001'])
            ->assertSessionHasErrors(['name', 'phone', 'district_id', 'upazila_id', 'postcode']);
    }

    /** @return array<string, string> */
    private static function address(): array
    {
        return [
            'name' => 'Example',
            'phone' => '01700000000',
            'district_id' => 'ds-3026',
            'upazila_id' => 'up-30260072',
            'postcode' => '1340',
        ];
    }
}
