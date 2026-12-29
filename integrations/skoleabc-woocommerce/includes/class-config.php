<?php
namespace SkoleABC\Eduars;

defined( 'ABSPATH' ) || exit;

/** Reads the setup from wp-config.php constants or environment variables. Nothing is stored in the database. */
final class Config {
	public static function ready(): bool {
		return self::enabled() && '' !== self::endpoint() && '' !== self::secret() && array() !== self::products();
	}

	public static function enabled(): bool {
		return true === filter_var( self::read( 'SKOLEABC_EDUARS_ENABLED' ), FILTER_VALIDATE_BOOLEAN );
	}

	/** The secret shared with Eduars. Too short counts as missing. Never log this value. */
	public static function secret(): string {
		$secret = self::read( 'SKOLEABC_EDUARS_SECRET' );
		return is_string( $secret ) && strlen( $secret ) >= 32 ? $secret : '';
	}

	/** Address of the webhook, or an empty string when the configured address is not acceptable. */
	public static function endpoint(): string {
		$base = self::base();
		return '' === $base ? '' : $base . '/api/skoleabc/webhook';
	}

	/**
	 * The page where the buyer redeems the code. The code goes after #, which browsers never send to a
	 * server, and the page removes it from the address at once.
	 */
	public static function redeem_url( string $token = '' ): string {
		$base = self::base();
		if ( '' === $base ) {
			return '';
		}
		return $base . '/da-dk/konto/indloes/' . ( '' === $token ? '' : '#kode=' . rawurlencode( $token ) );
	}

	private static function base(): string {
		$url = self::read( 'SKOLEABC_EDUARS_URL' );
		if ( ! is_string( $url ) || '' === $url ) {
			return '';
		}
		$parts = wp_parse_url( $url );
		if ( ! is_array( $parts ) || empty( $parts['scheme'] ) || empty( $parts['host'] ) ) {
			return '';
		}
		if ( isset( $parts['user'] ) || isset( $parts['pass'] ) || isset( $parts['query'] ) || isset( $parts['fragment'] ) ) {
			return '';
		}
		if ( ! in_array( $parts['path'] ?? '', array( '', '/' ), true ) ) {
			return '';
		}
		$scheme = strtolower( $parts['scheme'] );
		// Plain http is only for a test on the same machine.
		$local = 'local' === wp_get_environment_type() && in_array( $parts['host'], array( '127.0.0.1', 'localhost' ), true );
		if ( 'https' !== $scheme && ! ( 'http' === $scheme && $local ) ) {
			return '';
		}
		$port = isset( $parts['port'] ) ? ':' . (int) $parts['port'] : '';
		return $scheme . '://' . $parts['host'] . $port;
	}

	/**
	 * Products that give access: WooCommerce product or variation id => Eduars product code.
	 *
	 * @return array<int, string>
	 */
	public static function products(): array {
		$map = self::read( 'SKOLEABC_EDUARS_PRODUCTS' );
		if ( is_string( $map ) ) {
			$map = json_decode( $map, true );
		}
		$products = array();
		foreach ( is_array( $map ) ? $map : array() as $id => $code ) {
			if ( (int) $id > 0 && is_string( $code ) && 1 === preg_match( '/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/D', $code ) ) {
				$products[ (int) $id ] = $code;
			}
		}
		return $products;
	}

	/** @return mixed */
	private static function read( string $name ) {
		if ( defined( $name ) ) {
			return constant( $name );
		}
		$value = getenv( $name );
		return false === $value ? null : $value;
	}
}
