<?php

declare(strict_types=1);

namespace Deshkit\Laravel;

use Deshkit\Deshkit;
use Illuminate\Support\Facades\Blade;
use Illuminate\Support\Facades\Validator as Validation;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Validator;

final class DeshkitServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->mergeConfigFrom(__DIR__ . '/../config/deshkit.php', 'deshkit');
    }

    public function boot(): void
    {
        $this->loadTranslationsFrom(__DIR__ . '/../lang', 'deshkit');
        $this->addRules();
        $this->addDirectives();
        if ($this->app->runningInConsole()) {
            $this->publishes([__DIR__ . '/../config/deshkit.php' => $this->app->configPath('deshkit.php')], 'deshkit-config');
            $this->publishes([__DIR__ . '/../lang' => $this->app->langPath('vendor/deshkit')], 'deshkit-lang');
            $this->publishesMigrations([__DIR__ . '/../database/migrations' => $this->app->databasePath('migrations')], 'deshkit-migrations');
        }
    }

    private function addRules(): void
    {
        $this->addRule('bd_phone', static function (string $value, array $types): bool {
            $result = Deshkit::parsePhone($value);

            return $result->valid && ($types === [] || \in_array($result->type, $types, true));
        });
        $this->addRule('bd_nid', static fn(string $value): bool => Deshkit::validateNid($value)->valid);
        $this->addRule('bd_birth_registration', static fn(string $value): bool => Deshkit::validateBirthRegistration($value)->valid);
        $this->addRule('bd_postcode', static fn(string $value): bool => Deshkit::validatePostcode($value)->valid);
        $this->addRule('bd_bin', static fn(string $value): bool => Deshkit::validateBin($value)->valid);
        $this->addRule('bd_etin', static fn(string $value): bool => Deshkit::validateEtin($value)->valid);
    }

    /** @param \Closure(string, list<string>): bool $passes */
    private function addRule(string $name, \Closure $passes): void
    {
        // A form can send a list where a number is expected. That is not valid, and must not be an error.
        Validation::extend($name, static fn(string $attribute, mixed $value, array $parameters): bool
            => (\is_string($value) || \is_int($value)) && $passes((string) $value, array_values(array_filter($parameters, \is_string(...)))));
        // The message is looked up when it is shown, because an app can change its language after it has started.
        // An app that has its own `validation.bd_phone` keeps it.
        Validation::replacer($name, static function (string $message, string $attribute, string $rule, array $parameters, Validator $validator) use ($name): string {
            if ($message !== "validation.{$name}") {
                return $message;
            }

            return trans("deshkit::validation.{$name}", ['attribute' => $validator->getDisplayableAttribute($attribute)]);
        });
    }

    private function addDirectives(): void
    {
        foreach (['taka', 'bangla_date', 'bangla_digits'] as $helper) {
            Blade::directive(lcfirst(str_replace('_', '', ucwords($helper, '_'))), static fn(string $arguments): string
                => "<?php echo e(\\{$helper}({$arguments})); ?>");
        }
    }
}
