<?php
/**
 * Removes waiting background jobs. The plugin has no settings in the database. Order data, including
 * the plugin's own protected meta on orders, is left on purpose. See README.md.
 */

defined( 'WP_UNINSTALL_PLUGIN' ) || exit;

if ( function_exists( 'as_unschedule_all_actions' ) ) {
	as_unschedule_all_actions( 'skoleabc_eduars_sync' );
}
