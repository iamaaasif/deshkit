<?php

declare(strict_types=1);

namespace Deshkit\Laravel\Tests;

use Deshkit\Laravel\DeshkitServiceProvider;

abstract class TestCase extends \Orchestra\Testbench\TestCase
{
    protected function getPackageProviders($app): array
    {
        return [DeshkitServiceProvider::class];
    }

    protected function defineEnvironment($app): void
    {
        // tools/laravel-test.sh can give a MySQL server. The default needs none.
        if (($host = getenv('TEST_MYSQL_HOST')) !== false) {
            $app['config']->set('database.default', 'mysql');
            $app['config']->set('database.connections.mysql.host', $host);
            $app['config']->set('database.connections.mysql.database', 'test');
            $app['config']->set('database.connections.mysql.username', 'root');
            $app['config']->set('database.connections.mysql.password', 'test');

            return;
        }
        $app['config']->set('database.default', 'testing');
        $app['config']->set('database.connections.testing', [
            'driver' => 'sqlite',
            'database' => ':memory:',
            'foreign_key_constraints' => true,
        ]);
    }
}
