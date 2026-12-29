<?php
namespace SkoleABC\Eduars;

defined( 'ABSPATH' ) || exit;

/**
 * Encrypts claim codes before they are saved on the order, so a database copy, an export or the
 * REST API does not reveal them. The key comes from the shared secret, which is not in the database.
 */
final class Code_Box {
	public static function lock( string $token, string $order_id, string $code ): string {
		$nonce = random_bytes( SODIUM_CRYPTO_SECRETBOX_NONCEBYTES );
		$plain = (string) wp_json_encode( array( $order_id, $code, $token ) );
		return base64_encode( $nonce . sodium_crypto_secretbox( $plain, $nonce, self::key() ) );
	}

	/** Gives an empty string when the code cannot be read, or belongs to another order or product. */
	public static function open( string $box, string $order_id, string $code ): string {
		$bytes = base64_decode( $box, true );
		if ( false === $bytes || strlen( $bytes ) <= SODIUM_CRYPTO_SECRETBOX_NONCEBYTES ) {
			return '';
		}
		$plain = sodium_crypto_secretbox_open(
			substr( $bytes, SODIUM_CRYPTO_SECRETBOX_NONCEBYTES ),
			substr( $bytes, 0, SODIUM_CRYPTO_SECRETBOX_NONCEBYTES ),
			self::key()
		);
		$data  = false === $plain ? null : json_decode( $plain, true );
		if ( ! is_array( $data ) || 3 !== count( $data ) || $data[0] !== $order_id || $data[1] !== $code ) {
			return '';
		}
		return (string) $data[2];
	}

	private static function key(): string {
		return hash_hkdf( 'sha256', Config::secret(), SODIUM_CRYPTO_SECRETBOX_KEYBYTES, 'skoleabc-eduars-code-v1' );
	}
}
