<?php
/**
 * Plugin Name: SkoleABC → Eduars (UDKAST)
 * Description: Fortæller Eduars, når et udvalgt produkt er betalt, refunderet eller annulleret. Slået fra som standard.
 * Version: 0.1.0-draft
 * Requires at least: 6.5
 * Requires PHP: 7.4
 * Requires Plugins: woocommerce
 * Text Domain: skoleabc-eduars
 *
 * Udkast. Må ikke installeres uden ejerens GO. Se README.md.
 */

namespace SkoleABC\Eduars;

defined( 'ABSPATH' ) || exit;

require_once __DIR__ . '/includes/class-config.php';
require_once __DIR__ . '/includes/class-client.php';
require_once __DIR__ . '/includes/class-code-box.php';
require_once __DIR__ . '/includes/class-order-state.php';
require_once __DIR__ . '/includes/class-ledger.php';
require_once __DIR__ . '/includes/class-sync.php';
require_once __DIR__ . '/includes/class-display.php';

add_action(
	'before_woocommerce_init',
	static function () {
		if ( class_exists( '\Automattic\WooCommerce\Utilities\FeaturesUtil' ) ) {
			\Automattic\WooCommerce\Utilities\FeaturesUtil::declare_compatibility( 'custom_order_tables', __FILE__, true );
		}
	}
);

add_action(
	'plugins_loaded',
	static function () {
		// Without complete configuration the plugin does nothing at all.
		if ( class_exists( 'WooCommerce' ) && Config::ready() ) {
			Sync::register();
			Display::register();
		}
	}
);

register_deactivation_hook( __FILE__, array( Sync::class, 'unschedule' ) );
